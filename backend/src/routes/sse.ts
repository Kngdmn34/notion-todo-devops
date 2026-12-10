import { Router, type Request, type Response } from 'express';
import { requireSession } from '../middleware/auth';
import { redisClient, redisSubscriber } from '../db/redis';
import {
  listWorkspaceAudience,
  scopeFromAuthContext,
  scopeKey,
  type WorkspaceScope,
} from '../services/workspaceAccess';

/**
 * Server-Sent Events for real-time task updates.
 *
 * Every event is scoped to a workspace and only delivered to sessions that can
 * access that workspace. Events are fanned out over Redis so the blue/green
 * replicas share a single event bus.
 */

const EVENT_CHANNEL = 'nofira:events';

/** Identifies this process so it can ignore the echo of its own publish. */
const INSTANCE_ID = `instance_${process.pid}_${Math.random().toString(36).slice(2, 8)}`;

/** Comment frame so idle streams survive proxy read timeouts. */
const HEARTBEAT_MS = 15_000;

/** Cap on concurrent streams per session. */
const MAX_CLIENTS_PER_SESSION = 10;

interface SseClient {
  id: string;
  res: Response;
  scope: WorkspaceScope;
  heartbeat: NodeJS.Timeout;
}

const clients = new Map<string, SseClient>();

let clientIdCounter = 0;

function write(client: SseClient, event: string, data: unknown): void {
  try {
    client.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    // Client disconnected — cleaned up on close.
  }
}

/**
 * Deliver an event to the sessions allowed to observe that workspace.
 * The audience is resolved per event so a client that gained access after
 * connecting (new workspace, new share) is served correctly.
 */
async function deliver(
  workspaceId: string,
  event: string,
  data: unknown,
): Promise<void> {
  if (clients.size === 0) return;

  const audience = await listWorkspaceAudience(workspaceId);
  if (audience.size === 0) return;

  for (const client of clients.values()) {
    if (audience.has(scopeKey(client.scope))) {
      write(client, event, data);
    }
  }
}

/**
 * Broadcast a task event to the sessions allowed to see it.
 *
 * `workspaceId` is passed explicitly rather than dug out of the payload so
 * every event type — including deletes, which carry only a task id — can be
 * filtered by access.
 */
export function broadcastEvent(
  workspaceId: string,
  event: string,
  data: unknown,
): void {
  void deliver(workspaceId, event, data).catch((err) =>
    console.error('SSE deliver failed:', err),
  );

  // Fan out to the other replicas. Redis echoes our own publish back to us,
  // so the payload carries INSTANCE_ID and the subscriber skips it.
  if (!redisClient.isOpen) return;
  void redisClient
    .publish(
      EVENT_CHANNEL,
      JSON.stringify({ instanceId: INSTANCE_ID, workspaceId, event, data }),
    )
    .catch((err) => console.error('SSE publish failed:', err));
}

/** Subscribe to events published by the other replicas. */
export async function startSseSubscription(): Promise<void> {
  if (!redisSubscriber.isOpen) return;

  await redisSubscriber.subscribe(EVENT_CHANNEL, (raw) => {
    try {
      const msg = JSON.parse(raw) as {
        instanceId: string;
        workspaceId: string;
        event: string;
        data: unknown;
      };
      if (msg.instanceId === INSTANCE_ID) return;
      void deliver(msg.workspaceId, msg.event, msg.data).catch((err) =>
        console.error('SSE deliver failed:', err),
      );
    } catch {
      // Malformed payload — ignore.
    }
  });
}

const sseRouter = Router();

sseRouter.use(requireSession);

sseRouter.get('/', (req: Request, res: Response) => {
  const scope = scopeFromAuthContext(req.authContext);
  if (!scope) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const key = scopeKey(scope);
  const openStreams = [...clients.values()].filter(
    (c) => scopeKey(c.scope) === key,
  ).length;
  if (openStreams >= MAX_CLIENTS_PER_SESSION) {
    res.status(429).json({
      error: 'Too many event streams open for this session',
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const id = `client_${++clientIdCounter}`;
  const client: SseClient = {
    id,
    res,
    scope,
    heartbeat: setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // Client disconnected.
      }
    }, HEARTBEAT_MS),
  };
  clients.set(id, client);

  write(client, 'connected', { clientId: id });

  req.on('close', () => {
    clearInterval(client.heartbeat);
    clients.delete(id);
  });
});

export { sseRouter };

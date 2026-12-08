import { Router, type Request, type Response } from 'express';

/**
 * Server-Sent Events (SSE) for real-time task updates.
 * Clients subscribe via GET /api/v1/events and receive events when tasks change.
 * In production, use Redis pub/sub to broadcast across multiple backend instances.
 */

const clients = new Map<string, Response>();

let clientIdCounter = 0;

const broadcastEvent = (event: string, data: unknown): void => {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients.values()) {
    try {
      res.write(payload);
    } catch {
      // Client disconnected — will be cleaned up on next write attempt.
    }
  }
}

const sseRouter = Router();

sseRouter.get('/events', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  const clientId = `client_${++clientIdCounter}`;
  clients.set(clientId, res);

  res.write(`event: connected\ndata: ${JSON.stringify({ clientId })}\n\n`);

  _req.on('close', () => {
    clients.delete(clientId);
  });
});

export { sseRouter, broadcastEvent };
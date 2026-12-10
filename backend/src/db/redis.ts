import { createClient, type RedisClientType } from 'redis';
import { env } from '../config/env';

/**
 * Redis is optional: rate limiting falls back to memory and the SSE bus goes
 * single-replica without it. A default client retries forever and emits an
 * error every second, which buries the startup log and hides the fact that
 * this instance is running degraded. Retries are capped instead.
 */
const RECONNECT_ATTEMPTS = 10;

/**
 * After this many rapid failures the client stops retrying and we take over
 * with a slow background probe. That keeps a long outage from logging an error
 * every second, while still recovering on its own once Redis comes back.
 */
const RECOVER_INTERVAL_MS = 30_000;

function reconnectStrategy(attempt: number): number | Error {
  if (attempt >= RECONNECT_ATTEMPTS) {
    return new Error('Redis reconnect attempts exhausted; switching to slow probe');
  }
  return Math.min(attempt * 250, 3000);
}

let recovering = false;

/** Reconnects a client that gave up, at most once per RECOVER_INTERVAL_MS. */
function scheduleRecovery(): void {
  if (recovering) return;
  recovering = true;
  setTimeout(() => {
    recovering = false;
    void tryRecover();
  }, RECOVER_INTERVAL_MS);
}

async function tryRecover(): Promise<void> {
  if (!redisClient.isOpen && !redisClient.isReady) {
    try {
      await redisClient.connect();
    } catch {
      scheduleRecovery();
      return;
    }
  }
  if (!redisSubscriber.isOpen) {
    try {
      await redisSubscriber.connect();
      await startSubscriber?.();
    } catch {
      /* retried on the next pass */
    }
  }
}

/** Set by index.ts so a recovered subscriber can resume the SSE bus. */
let startSubscriber: (() => Promise<void>) | undefined;

export function onSubscriberReady(fn: () => Promise<void>): void {
  startSubscriber = fn;
}

const clientOptions = {
  url: env.REDIS_URL,
  socket: { reconnectStrategy },
} as const;

function describe(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export const redisClient: RedisClientType = createClient(clientOptions);

/** A subscribed connection cannot issue other commands, so it needs its own client. */
export const redisSubscriber: RedisClientType = createClient(clientOptions);

// Log the first failure only; a retry storm is noise, not information.
let clientErrorLogged = false;
let subscriberErrorLogged = false;

redisClient.on('error', (err) => {
  if (clientErrorLogged) return;
  clientErrorLogged = true;
  console.error(`Redis unavailable (${describe(err)}); retrying in background.`);
});

redisClient.on('end', () => scheduleRecovery());

redisSubscriber.on('error', (err) => {
  if (subscriberErrorLogged) return;
  subscriberErrorLogged = true;
  console.error(`Redis subscriber unavailable (${describe(err)}).`);
});

redisClient.on('ready', () => {
  clientErrorLogged = false;
  console.log('Redis connected');
});

/**
 * Best-effort connect. Never throws: callers keep working with the in-memory
 * rate limiter and single-replica SSE delivery when Redis is down.
 */
export async function connectRedis(): Promise<boolean> {
  try {
    await redisClient.connect();
  } catch (err) {
    console.warn(
      `Redis unavailable (${describe(err)}). Running with in-memory rate limiting and single-replica events.`,
    );
    scheduleRecovery();
    return false;
  }

  try {
    await redisSubscriber.connect();
  } catch (err) {
    // The event bus degrades to single-replica delivery, everything else works.
    console.warn('Redis subscriber connection failed:', describe(err));
  }
  return true;
}

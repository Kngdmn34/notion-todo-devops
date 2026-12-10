import { resolveSecrets } from './config/secrets';

async function main(): Promise<void> {
  await resolveSecrets();

  const [
    { createApp },
    { env },
    { pool },
    { connectRedis, onSubscriberReady },
    { startSseSubscription },
    { startRecurringRunner },
  ] = await Promise.all([
    import('./app'),
    import('./config/env'),
    import('./db/pool'),
    import('./db/redis'),
    import('./routes/sse'),
    import('./services/recurringRunner'),
  ]);

  const app = createApp();

  // Redis is optional. connectRedis never rejects; it reports whether the
  // multi-replica features (shared rate limits, cross-instance SSE) are live.
  // A later reconnect resumes the subscriber on its own.
  onSubscriberReady(startSseSubscription);
  void connectRedis().then(async (connected) => {
    if (connected) await startSseSubscription();
    else console.warn('Starting in degraded mode: rate limits are per-instance.');
  });

  // Recurring tasks: poll for due schedules and generate the next instance.
  const stopRecurringRunner = startRecurringRunner();

  const server = app.listen(env.PORT, env.HOST, () => {
    console.log(`Backend API listening on http://${env.HOST}:${env.PORT}`);
    console.log(`Object storage endpoint configured at ${env.AWS_ENDPOINT_URL_S3}`);
  });

  async function shutdown(signal: string): Promise<void> {
    console.log(`Received ${signal}, shutting down backend server...`);
    stopRecurringRunner();
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});

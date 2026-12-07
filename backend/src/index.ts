import { resolveSecrets } from './config/secrets';

async function main(): Promise<void> {
  await resolveSecrets();

  const [{ createApp }, { env }, { pool }, { connectRedis }] = await Promise.all([
    import('./app'),
    import('./config/env'),
    import('./db/pool'),
    import('./db/redis'),
  ]);

  const app = createApp();

  connectRedis()
    .then(() => {
      console.log('Connected to Redis');
    })
    .catch((err) => {
      console.error('Redis connection error:', err);
    });

  const server = app.listen(env.PORT, env.HOST, () => {
    console.log(`Backend API listening on http://${env.HOST}:${env.PORT}`);
    console.log(`Floci endpoint configured at ${env.FLOCI_ENDPOINT}`);
  });

  async function shutdown(signal: string): Promise<void> {
    console.log(`Received ${signal}, shutting down backend server...`);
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

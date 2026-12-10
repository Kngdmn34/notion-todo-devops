import { Router, type Request, type Response } from 'express';
import { env } from '../config/env';
import { checkFlociHealth } from '../config/floci';
import { checkDbHealth } from '../db/pool';

export const healthRouter = Router();

/**
 * Liveness: the process is up and serving HTTP.
 *
 * Cheap on purpose — this is what container health checks and the frontend
 * status probe call, so it must not wait on Postgres, Redis or object storage.
 */
healthRouter.get('/live', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

/** Readiness: the process plus the dependencies it needs to serve data. */
healthRouter.get('/', async (_req: Request, res: Response) => {
  const [postgres, floci] = await Promise.all([checkDbHealth(), checkFlociHealth()]);

  res.status(200).json({
    status: 'ok',
    service: 'notion-todo-backend',
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    endpoints: {
      apiBase: `http://${env.HOST}:${env.PORT}/api/v1`,
      flociEndpoint: env.FLOCI_ENDPOINT,
      flociUi: env.FLOCI_UI_URL,
      redisUrl: env.REDIS_URL,
    },
    dependencies: {
      postgres,
      floci,
    },
  });
});
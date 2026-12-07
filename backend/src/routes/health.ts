import { Router, type Request, type Response } from 'express';
import { env } from '../config/env';
import { checkFlociHealth } from '../config/floci';
import { checkDbHealth } from '../db/pool';

export const healthRouter = Router();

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
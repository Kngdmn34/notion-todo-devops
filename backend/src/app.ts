import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { attachAuthContext } from './middleware/auth';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { rateLimit } from './middleware/rateLimit';
import { apiV1Router } from './routes';
import { healthRouter } from './routes/health';

export function createApp() {
  const app = express();

  app.set('trust proxy', 2);

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Guest-Token'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(attachAuthContext);

  app.use(rateLimit());

  app.use('/health', healthRouter);
  app.use('/api/v1', apiV1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
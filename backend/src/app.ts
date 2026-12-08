import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { attachAuthContext } from './middleware/auth';
import { structuredLogger } from './middleware/structuredLogger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { rateLimit } from './middleware/rateLimit';
import { recordRequest, metricsRouter } from './middleware/prometheus';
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
  app.use(structuredLogger);
  app.use(attachAuthContext);

  app.use(rateLimit());

  // Record request metrics (runs after response completes via structuredLogger's res.on('finish')).
  // We capture status via a wrapper since Express doesn't expose it synchronously here.
  app.use((_req, res, next) => {
    const originalSend = res.send.bind(res);
    res.send = (body?: any) => {
      recordRequest(res.statusCode);
      return originalSend(body);
    };
    next();
  });

  app.use('/metrics', metricsRouter);
  app.use('/health', healthRouter);
  app.use('/api/v1', apiV1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
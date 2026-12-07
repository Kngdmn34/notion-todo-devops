import { Router } from 'express';
import { authRouter } from './auth';
import { guestSessionsRouter } from './guestSessions';
import { healthRouter } from './health';
import { tasksRouter } from './tasks';
import { workspacesRouter } from './workspaces';

export const apiV1Router = Router();

apiV1Router.use('/auth', authRouter);
apiV1Router.use('/health', healthRouter);
apiV1Router.use('/guest-sessions', guestSessionsRouter);
apiV1Router.use('/guest/sessions', guestSessionsRouter);
apiV1Router.use('/workspaces', workspacesRouter);
apiV1Router.use('/tasks', tasksRouter);

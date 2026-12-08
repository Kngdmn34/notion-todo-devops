import type { NextFunction, Request, Response } from 'express';

/**
 * Structured JSON logger middleware.
 * Emits one JSON log line per request with request ID, method, path, status, latency, and user context.
 * Replace console.log with a real transport (Pino, Winston, Loki, etc.) in production.
 */

let requestCounter = 0;

export function structuredLogger(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const start = Date.now();
  const requestId = `req_${Date.now()}_${++requestCounter}`;
  (req as Request & { logId?: string }).logId = requestId;

  const startMsg = {
    level: 'info',
    message: 'request_started',
    requestId,
    method: req.method,
    path: req.path,
    ip: req.ip,
    userAgent: req.get('user-agent') ?? null,
    timestamp: new Date().toISOString(),
  };
  console.log(JSON.stringify(startMsg));

  res.on('finish', () => {
    const latency = Date.now() - start;
    const log = {
      level: 'info',
      message: 'request_completed',
      requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      latencyMs: latency,
      ip: req.ip,
      userId:
        (req as Request & { authContext?: { userId?: string } })
          .authContext?.userId ?? null,
      timestamp: new Date().toISOString(),
    };
    console.log(JSON.stringify(log));
  });

  next();
}

export default structuredLogger;
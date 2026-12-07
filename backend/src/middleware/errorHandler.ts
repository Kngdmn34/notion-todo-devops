import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} does not exist`,
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation Error',
      details: err.flatten(),
    });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  const parserStatus =
    typeof (err as { status?: number }).status === 'number'
      ? (err as { status: number }).status
      : undefined;
  if (err instanceof SyntaxError && parserStatus && parserStatus >= 400) {
    res.status(parserStatus).json({
      error: 'Bad Request',
      message: 'Malformed JSON body',
    });
    return;
  }

  const status =
    typeof (err as { statusCode?: number }).statusCode === 'number' &&
    (err as { statusCode: number }).statusCode >= 400
      ? (err as { statusCode: number }).statusCode
      : 500;

  const message = err instanceof Error ? err.message : 'Internal Server Error';
  console.error('Unhandled API error:', err);
  res.status(status).json({
    error: status >= 500 ? 'Internal Server Error' : 'Request Failed',
    message,
  });
}
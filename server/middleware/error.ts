import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: err.issues[0]?.message || 'Validation failed.',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (err instanceof Error) {
    if (err.message.includes('File too large')) {
      res.status(413).json({ error: 'Uploaded file exceeds the size limit.' });
      return;
    }
    if (err.message.includes('Only JPEG') || err.message.includes('valid .csv')) {
      res.status(400).json({ error: err.message });
      return;
    }
    console.error('[API Error]', err);
    res.status(500).json({ error: err.message || 'Internal server error.' });
    return;
  }

  res.status(500).json({ error: 'Unexpected server error.' });
}

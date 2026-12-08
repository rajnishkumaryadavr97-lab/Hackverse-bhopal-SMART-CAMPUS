import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';
import { getDb, type UserRole, type UserRecord } from '../config/store.ts';

export interface AuthPayload {
  userId: string;
  role: UserRole;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user?: UserRecord;
  auth?: AuthPayload;
}

export const SESSION_COOKIE_NAME = 'campusone_session';

export function signAuthToken(payload: AuthPayload): string {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: '7d' });
}

export function verifyAuthToken(token: string): AuthPayload | null {
  try {
    return jwt.verify(token, env.jwtSecret) as AuthPayload;
  } catch {
    return null;
  }
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const parts = cookieHeader.split(';').map((c) => c.trim());
    for (const part of parts) {
      if (part.startsWith(`${SESSION_COOKIE_NAME}=`)) {
        return decodeURIComponent(part.slice(SESSION_COOKIE_NAME.length + 1));
      }
    }
  }
  return null;
}

function isHttpsRequest(req?: Request): boolean {
  if (env.nodeEnv === 'production' || env.appUrl.startsWith('https://')) {
    return true;
  }
  if (!req) return false;
  const proto = req.headers['x-forwarded-proto'];
  return req.secure || (typeof proto === 'string' && proto.includes('https'));
}

export function setSessionCookie(res: Response, token: string, req?: Request): void {
  const isHttps = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    attrs.push('Secure');
    attrs.push('Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(res: Response, req?: Request): void {
  const isHttps = isHttpsRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    isHttps ? 'SameSite=None' : 'SameSite=Lax',
  ];
  if (isHttps) {
    attrs.push('Secure');
    attrs.push('Partitioned');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
  const token = extractTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  if (!hasBearer && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.headers.origin;
    const expectedHost = (req.headers['x-forwarded-host'] as string) || req.headers.host;
    const xRequestedWith = req.headers['x-requested-with'];
    if (origin && expectedHost) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== expectedHost && !xRequestedWith) {
          res.status(403).json({ error: 'Cross-origin state-changing request rejected.' });
          return;
        }
      } catch {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    } else if (!xRequestedWith) {
      res.status(403).json({ error: 'Missing request origin or Authorization header.' });
      return;
    }
  }

  const decoded = verifyAuthToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Session expired or invalid token.' });
    return;
  }

  const db = getDb();
  const user = db.users.find((u) => u.id === decoded.userId);
  if (!user) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }

  if (user.verificationStatus === 'suspended' || user.verificationStatus === 'rejected') {
    res.status(403).json({ error: `Account is ${user.verificationStatus}. Contact campus administration.` });
    return;
  }

  req.auth = decoded;
  req.user = user;
  next();
}

export function requireVerified(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.user.verificationStatus !== 'verified') {
    res.status(403).json({
      error: 'Your account is pending administrator verification before accessing this campus service.',
      verificationStatus: req.user.verificationStatus,
    });
    return;
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    if (req.user.verificationStatus !== 'verified') {
      res.status(403).json({ error: 'Account must be verified to perform privileged actions.' });
      return;
    }
    next();
  };
}

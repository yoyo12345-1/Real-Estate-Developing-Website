import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  bio: string;
  avatarUrl: string;
  role: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: DbUser;
}

async function resolveBearerToken(req: Request): Promise<DecodedIdToken | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  return adminAuth.verifyIdToken(token);
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const decoded = await resolveBearerToken(req);
    if (decoded) {
      req.firebaseUser = decoded;
      req.appUser = await getOrCreateUser({
        uid: decoded.uid,
        email: decoded.email ?? '',
        name: decoded.name,
        picture: decoded.picture,
        emailVerified: decoded.email_verified,
      });
    }
  } catch {
    // Public request continues unauthenticated
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const decoded = await resolveBearerToken(req);
    if (!decoded) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    const dbUser = await getOrCreateUser({
      uid: decoded.uid,
      email: decoded.email ?? '',
      name: decoded.name,
      picture: decoded.picture,
      emailVerified: decoded.email_verified,
    });
    if (!dbUser.isActive) {
      res.status(403).json({ error: 'This account has been deactivated. Contact an administrator.' });
      return;
    }
    req.firebaseUser = decoded;
    req.appUser = dbUser;
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ error: 'Your session expired or is invalid. Please sign in again.' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  await requireAuth(req, res, () => {
    if (!req.appUser || req.appUser.role !== 'admin') {
      res.status(403).json({ error: 'Administrator access is required for this action.' });
      return;
    }
    next();
  });
};

import { env } from '../config/env.js';
import { prisma } from '../models/prisma.js';
import { verifySessionToken } from '../utils/session.js';

export const SAFE_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  currency: true,
  timezone: true,
  createdAt: true,
  updatedAt: true,
};

function extractToken(req) {
  const cookieToken = req.cookies?.[env.sessionCookieName];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  return null;
}

function unauthorized(message = 'Authentication required.') {
  const error = new Error(message);
  error.statusCode = 401;
  return error;
}

/**
 * Protects routes by validating the signed HTTP-only session cookie
 * (or Bearer token) and loading the current user from PostgreSQL.
 */
export async function requireAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    const payload = verifySessionToken(token);

    if (!payload) {
      return next(unauthorized('Invalid or expired session. Please sign in.'));
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: SAFE_USER_SELECT,
    });

    if (!user) {
      return next(unauthorized('Session user no longer exists.'));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

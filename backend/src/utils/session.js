import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function signPayload(payloadB64) {
  return createHmac('sha256', env.sessionSecret)
    .update(payloadB64)
    .digest('base64url');
}

export function signSessionToken(userId, tokenVersion = 0) {
  const now = Date.now();
  const ttlMs = env.sessionTtlDays * MS_PER_DAY;
  const payload = {
    sub: userId,
    ver: Number(tokenVersion) || 0,
    iat: now,
    exp: now + ttlMs,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(payloadB64);
  return `${payloadB64}.${signature}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, signature] = parts;
  if (!payloadB64 || !signature) return null;

  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (sigBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload?.sub || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
    maxAge: env.sessionTtlDays * MS_PER_DAY,
  };
}

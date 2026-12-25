/**
 * Lightweight in-memory rate limiter for authentication recovery endpoints.
 * Note: For multi-instance production deployments, replace with a Redis-backed store.
 */
export function createRateLimiter({
  windowMs,
  maxRequests,
  keyPrefix = 'rl',
  includeEmailInKey = false,
  message = 'Too many requests. Please try again later.',
}) {
  const buckets = new Map();

  function cleanup(now) {
    for (const [key, entry] of buckets.entries()) {
      if (now >= entry.resetAt) {
        buckets.delete(key);
      }
    }
  }

  return function rateLimiter(req, res, next) {
    const now = Date.now();
    if (buckets.size > 500) {
      cleanup(now);
    }

    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const emailPart =
      includeEmailInKey && typeof req.body?.email === 'string'
        ? `:${req.body.email.trim().toLowerCase()}`
        : '';
    const key = `${keyPrefix}:${ip}${emailPart}`;

    let entry = buckets.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remainingMs = Math.max(0, entry.resetAt - now);

    if (entry.count > maxRequests) {
      const retryAfterSec = Math.ceil(remainingMs / 1000);
      res.set('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: {
          message,
          retryAfterSeconds: retryAfterSec,
        },
      });
    }

    return next();
  };
}

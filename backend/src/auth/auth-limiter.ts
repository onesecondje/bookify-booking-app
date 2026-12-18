import type { Response } from 'express';

export function createAuthLimiter() {
  const attempts = new Map<string, number>();
  const windowMs = 15 * 60 * 1000;
  let windowEndsAt = 0;
  let totalAttempts = 0;
  let pending = 0;

  return async (email: string, res: Response, authenticate: () => Promise<void>) => {
    const now = Date.now();
    if (now >= windowEndsAt) {
      attempts.clear();
      totalAttempts = 0;
      windowEndsAt = now + windowMs;
    }
    const emailAttempts = attempts.get(email) ?? 0;
    if (emailAttempts >= 12 || totalAttempts >= 120 || pending >= 4) {
      const retryAfter = pending >= 4 ? 1 : Math.ceil((windowEndsAt - now) / 1000);
      res.set('Retry-After', String(retryAfter)).status(429).json({ error: 'Try again later.' });
      return;
    }
    attempts.set(email, emailAttempts + 1);
    totalAttempts += 1;
    pending += 1;

    try {
      await authenticate();
    } finally {
      pending -= 1;
    }
  };
}

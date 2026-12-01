const windowMs = 15 * 60_000;
const maxAttemptsPerPhone = 4;
const maxPublicAttempts = 40;

export function createPublicBookingRateLimit(now = () => performance.now()) {
  const attempts: { key: string; at: number }[] = [];

  return (businessId: string, phone: string): number | null => {
    const time = now();
    while (attempts[0] && attempts[0].at <= time - windowMs) {
      attempts.shift();
    }

    // The booking parser has already removed formatting. Treat the optional plus alike.
    const key = `${businessId.toLowerCase()}:${phone.replace(/^\+/, '')}`;
    const matching = attempts.filter((attempt) => attempt.key === key);
    const firstMatching = matching[0];
    const firstOverall = attempts[0];
    const retryAt = Math.max(
      firstMatching && matching.length >= maxAttemptsPerPhone ? firstMatching.at + windowMs : time,
      firstOverall && attempts.length >= maxPublicAttempts ? firstOverall.at + windowMs : time,
    );
    if (retryAt > time) {
      return Math.ceil((retryAt - time) / 1000);
    }
    attempts.push({ key, at: time });
    return null;
  };
}

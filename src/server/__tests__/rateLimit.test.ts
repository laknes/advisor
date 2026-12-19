import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryRaw = vi.fn();
const deleteMany = vi.fn();

vi.mock('@/lib/db', () => ({
  prisma: {
    $queryRaw: (...args: unknown[]) => queryRaw(...args),
    rateLimitBucket: { deleteMany: (...args: unknown[]) => deleteMany(...args) },
  },
}));

import { consumeRateLimit, getTrustedClientIp, isRateLimited } from '@/server/rateLimit';
import { NextRequest } from 'next/server';

describe('shared rate limiter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.TRUSTED_PROXY_COUNT = '1';
  });

  it('uses the single client address supplied by the trusted reverse proxy', () => {
    const request = new NextRequest('http://localhost', {
      headers: { 'x-forwarded-for': '203.0.113.9', 'x-real-ip': '203.0.113.9' },
    });
    expect(getTrustedClientIp(request)).toBe('203.0.113.9');
  });

  it('fails closed when the database increment returns a count above the limit', async () => {
    queryRaw.mockResolvedValueOnce([{ count: 4, windowStart: new Date() }]);
    const result = await consumeRateLimit({ key: 'test:key', limit: 3, windowMs: 60_000 });
    expect(result.allowed).toBe(false);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('reports an active bucket as limited', async () => {
    queryRaw.mockResolvedValueOnce([{ count: 3, windowStart: new Date() }]);
    await expect(isRateLimited('test:key', 3, 60_000)).resolves.toBe(true);
  });
});

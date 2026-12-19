import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const deps = vi.hoisted(() => ({
  verifyEmail: vi.fn(), enforceRateLimits: vi.fn().mockResolvedValue(null), getTrustedClientIp: vi.fn().mockReturnValue('127.0.0.1'),
  rateLimitKey: (scope: string, value: string) => `${scope}:${value}`,
  handleError: vi.fn((error) => Response.json({ error: String(error) }, { status: 500 })),
  successResponse: vi.fn((data) => Response.json({ data })),
}));
vi.mock('@/server/services/UserService', () => ({ UserService: { verifyEmail: deps.verifyEmail } }));
vi.mock('@/server/rateLimit', () => ({ enforceRateLimits: deps.enforceRateLimits, getTrustedClientIp: deps.getTrustedClientIp, rateLimitKey: deps.rateLimitKey }));
vi.mock('@/server/middleware', () => ({ handleError: deps.handleError, successResponse: deps.successResponse }));

import { GET, POST } from '@/app/api/auth/verify-email/route';

describe('/api/auth/verify-email', () => {
  beforeEach(() => vi.clearAllMocks());

  it('GET redirects to a localized confirmation page without consuming the token', async () => {
    const req = new NextRequest('https://app.example/api/auth/verify-email?lang=en&email=a%40example.com&token=some-opaque-token-value');
    const response = await GET(req);
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toContain('/en/auth/verify-email?email=a%40example.com&token=some-opaque-token-value');
    expect(deps.verifyEmail).not.toHaveBeenCalled();
  });

  it('POST verifies after rate limiting', async () => {
    deps.verifyEmail.mockResolvedValueOnce({ verified: true });
    const req = new NextRequest('https://app.example/api/auth/verify-email', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'User@Example.com', token: 'some-opaque-token-value' }),
    });
    const response = await POST(req);
    expect(response.status).toBe(200);
    expect(deps.verifyEmail).toHaveBeenCalledWith('user@example.com', 'some-opaque-token-value');
    expect(deps.enforceRateLimits).toHaveBeenCalled();
  });
});

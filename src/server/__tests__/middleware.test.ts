import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { findUnique, verifyToken } = vi.hoisted(() => ({ findUnique: vi.fn(), verifyToken: vi.fn() }));
vi.mock('@/lib/db', () => ({ prisma: { user: { findUnique } } }));
vi.mock('@/lib/auth', () => ({ verifyToken }));
vi.mock('@/server/services/LogService', () => ({ LogService: { log: vi.fn() } }));

import { getAuthPayload, isAdminEmail, requireAdmin, requireAuth } from '@/server/middleware';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('admin authorization', () => {
  it('does not treat an unverified allowlisted email as admin', () => {
    vi.stubEnv('ADMIN_EMAILS', 'owner@example.com');
    expect(isAdminEmail('owner@example.com', false)).toBe(false);
    expect(isAdminEmail('owner@example.com', true)).toBe(true);
  });

  it('returns 403 for a normal user even when their email is allowlisted', async () => {
    vi.stubEnv('ADMIN_EMAILS', 'owner@example.com');
    verifyToken.mockReturnValue({ userId: 'user-1', email: 'owner@example.com', tokenVersion: 0 });
    findUnique.mockResolvedValue({ id: 'user-1', email: 'owner@example.com', name: 'Owner', verified: false, role: 'USER', tokenVersion: 0 });
    const request = new NextRequest('http://localhost/api/admin/example', {
      headers: { authorization: 'Bearer valid-token' },
    });

    await expect(requireAdmin(request)).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
  });

  it('accepts a session cookie only for same-origin state-changing requests', () => {
    verifyToken.mockReturnValue({ userId: 'user-1', email: 'owner@example.com', tokenVersion: 0 });
    const sameOrigin = new NextRequest('https://app.example/api/profile', {
      method: 'POST', headers: { cookie: 'portfolio_advisor_token=valid-token', host: 'app.example', origin: 'https://app.example' },
    });
    expect(getAuthPayload(sameOrigin).userId).toBe('user-1');
    const request = new NextRequest('https://app.example/api/profile', {
      method: 'POST', headers: { cookie: 'portfolio_advisor_token=valid-token', host: 'app.example' },
    });
    expect(() => getAuthPayload(request)).toThrow('درخواست بین‌سایتی مجاز نیست');
  });

  it('rejects a JWT when its token version no longer matches the account', async () => {
    verifyToken.mockReturnValue({ userId: 'user-1', email: 'owner@example.com', tokenVersion: 0 });
    findUnique.mockResolvedValue({ id: 'user-1', email: 'owner@example.com', name: 'Owner', verified: true, role: 'USER', tokenVersion: 1 });
    const request = new NextRequest('http://localhost/api/profile', { headers: { authorization: 'Bearer old-token' } });
    await expect(requireAuth(request)).rejects.toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });
  });
});

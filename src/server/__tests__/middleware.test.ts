import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { findUnique, verifyToken } = vi.hoisted(() => ({ findUnique: vi.fn(), verifyToken: vi.fn() }));
vi.mock('@/lib/db', () => ({ prisma: { user: { findUnique } } }));
vi.mock('@/lib/auth', () => ({ verifyToken }));
vi.mock('@/server/services/LogService', () => ({ LogService: { log: vi.fn() } }));

import { isAdminEmail, requireAdmin } from '@/server/middleware';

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
    verifyToken.mockReturnValue({ userId: 'user-1', email: 'owner@example.com' });
    findUnique.mockResolvedValue({ id: 'user-1', email: 'owner@example.com', name: 'Owner', verified: false, role: 'USER' });
    const request = new NextRequest('http://localhost/api/admin/example', {
      headers: { authorization: 'Bearer valid-token' },
    });

    await expect(requireAdmin(request)).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
  });
});

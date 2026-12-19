import { beforeEach, describe, expect, it, vi } from 'vitest';

const deps = vi.hoisted(() => ({
  cookies: vi.fn(), redirect: vi.fn(), verifyToken: vi.fn(), findUnique: vi.fn(),
}));
vi.mock('next/headers', () => ({ cookies: deps.cookies }));
vi.mock('next/navigation', () => ({ redirect: deps.redirect }));
vi.mock('@/lib/auth', () => ({ verifyToken: deps.verifyToken }));
vi.mock('@/lib/db', () => ({ prisma: { user: { findUnique: deps.findUnique } } }));
vi.mock('@/components/AdminSidebar', () => ({ AdminSidebar: () => null }));

import AdminLayout from '@/app/[lang]/admin/layout';

describe('admin layout server authorization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    deps.cookies.mockResolvedValue({ get: () => ({ value: 'session' }) });
    deps.verifyToken.mockReturnValue({ userId: 'admin-1', tokenVersion: 2 });
    deps.redirect.mockImplementation((path: string) => { throw new Error(`redirect:${path}`); });
  });

  it('redirects non-admin users before returning the admin shell', async () => {
    deps.findUnique.mockResolvedValue({ role: 'USER', tokenVersion: 2 });
    await expect(AdminLayout({ children: 'private admin UI', params: Promise.resolve({ lang: 'fa' }) }))
      .rejects.toThrow('redirect:/fa/dashboard');
    expect(deps.findUnique).toHaveBeenCalledWith({ where: { id: 'admin-1' }, select: { role: true, tokenVersion: true } });
  });

  it('redirects when the session was revoked', async () => {
    deps.findUnique.mockResolvedValue({ role: 'ADMIN', tokenVersion: 3 });
    await expect(AdminLayout({ children: null, params: Promise.resolve({ lang: 'en' }) }))
      .rejects.toThrow('redirect:/en/dashboard');
  });

  it('renders the shell only for an active database admin', async () => {
    deps.findUnique.mockResolvedValue({ role: 'ADMIN', tokenVersion: 2 });
    const result = await AdminLayout({ children: 'admin content', params: Promise.resolve({ lang: 'en' }) });
    expect(result).toBeTruthy();
    expect(deps.redirect).not.toHaveBeenCalled();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const getPublicSettingsMap = vi.hoisted(() => vi.fn());
vi.mock('@/server/services/SettingsService', () => ({ SettingsService: { getPublicSettingsMap } }));

import { GET, resolveFaviconTarget } from '@/app/api/site/favicon/route';

describe('site favicon redirect', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('FAVICON_ALLOWED_HOSTS', 'cdn.example.com');
  });

  it('accepts same-origin paths and explicitly allowlisted hosts', () => {
    expect(resolveFaviconTarget('/api/uploads/site/logo.ico', 'https://app.example/').href).toBe('https://app.example/api/uploads/site/logo.ico');
    expect(resolveFaviconTarget('https://cdn.example.com/site.ico', 'https://app.example/').href).toBe('https://cdn.example.com/site.ico');
  });

  it.each(['//evil.example/icon.ico', 'javascript:alert(1)', 'https://evil.example/icon.ico', '/\\evil.example/icon.ico'])('falls back for unsafe target %s', (value) => {
    expect(resolveFaviconTarget(value, 'https://app.example/').href).toBe('https://app.example/favicon.ico');
  });

  it('returns a safe redirect for a legacy-configured public image URL', async () => {
    getPublicSettingsMap.mockResolvedValueOnce({ site_favicon_url: '/uploads/site/1730000000000-00000000-0000-4000-8000-000000000000.ico' });
    const response = await GET(new NextRequest('https://app.example/api/site/favicon'));
    expect(response.headers.get('location')).toBe('https://app.example/uploads/site/1730000000000-00000000-0000-4000-8000-000000000000.ico');
  });
});

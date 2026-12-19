import { NextRequest } from 'next/server';
import { SettingsService } from '@/server/services/SettingsService';

export const dynamic = 'force-dynamic';

export function resolveFaviconTarget(configuredUrl: string, requestUrl: string) {
  const fallback = new URL('/favicon.ico', requestUrl);
  const value = configuredUrl.trim();
  if (!value || value.startsWith('//') || value.startsWith('/\\') || /[\u0000-\u001f\\]/.test(value)) return fallback;

  try {
    const requestOrigin = new URL(requestUrl);
    if (value.startsWith('/')) return new URL(value, requestOrigin);

    const target = new URL(value);
    if (target.protocol !== 'https:' && target.protocol !== 'http:') return fallback;
    if (target.origin === requestOrigin.origin) return target;
    const allowedHosts = (process.env.FAVICON_ALLOWED_HOSTS || '').split(',').map((host) => host.trim().toLowerCase()).filter(Boolean);
    return allowedHosts.includes(target.host.toLowerCase()) ? target : fallback;
  } catch {
    return fallback;
  }
}

export async function GET(request: NextRequest) {
  try {
    const settings = await SettingsService.getPublicSettingsMap();
    const configuredUrl = String(settings.site_favicon_url || '/favicon.ico');
    const target = resolveFaviconTarget(configuredUrl, request.url);

    return new Response(null, {
      status: 307,
      headers: {
        Location: target.href,
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch {
    return new Response(null, {
      status: 307,
      headers: {
        Location: new URL('/favicon.ico', request.url).href,
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  }
}

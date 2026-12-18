import { NextRequest } from 'next/server';
import { SettingsService } from '@/server/services/SettingsService';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const settings = await SettingsService.getPublicSettingsMap();
    const configuredUrl = String(settings.site_favicon_url || '/favicon.ico');
    const target = new URL(configuredUrl, request.url);

    if (target.protocol !== 'http:' && target.protocol !== 'https:') {
      target.href = new URL('/favicon.ico', request.url).href;
    }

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

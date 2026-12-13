import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleError, requireAdmin, successResponse } from '@/server/middleware';
import { SettingsService } from '@/server/services/SettingsService';

const ContentSchema = z.object({
  pageKey: z.string().regex(/^\/(?:[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)?$/).max(300),
  values: z.record(z.string().min(1), z.string().max(3000)).refine((values) => Object.keys(values).length <= 80),
});

export async function PUT(req: NextRequest) {
  try {
    await requireAdmin(req);
    const parsed = ContentSchema.safeParse(await req.json());
    if (!parsed.success) return Response.json({ error: 'Invalid page content' }, { status: 400 });

    const { pageKey, values } = parsed.data;
    const current = await SettingsService.getSettingsMap(false);
    const all = (current.inline_content_overrides || {}) as Record<string, Record<string, string>>;
    all[pageKey] = { ...(all[pageKey] || {}), ...values };
    await SettingsService.updateSettings([{ key: 'inline_content_overrides', value: all }]);

    return successResponse({ pageKey }, 'Page content updated');
  } catch (error) {
    return handleError(error);
  }
}

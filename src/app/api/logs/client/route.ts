import { NextRequest } from 'next/server';
import { z } from 'zod';
import { handleError, successResponse } from '@/server/middleware';
import { LogService } from '@/server/services/LogService';
import { formatZodError } from '@/lib/errors';
import { enforceRateLimits, getTrustedClientIp, rateLimitKey } from '@/server/rateLimit';

const ClientLogSchema = z.object({
  message: z.string().min(1).max(2000),
  stack: z.string().max(8000).optional(),
  url: z.string().max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const limited = await enforceRateLimits([{
      key: rateLimitKey('client-log-ip', getTrustedClientIp(req)), limit: 20, windowMs: 60_000,
    }]);
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const result = ClientLogSchema.safeParse(body);
    if (!result.success) {
      return successResponse({ accepted: false, errors: formatZodError(result.error) }, 'Ignored', 202);
    }

    await LogService.log({
      level: 'error',
      source: 'client',
      message: result.data.message,
      stack: result.data.stack,
      route: result.data.url,
    });

    return successResponse({ accepted: true }, 'Logged', 202);
  } catch (error) {
    return handleError(error);
  }
}

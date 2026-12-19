import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { UserService } from '@/server/services/UserService';
import { enforceRateLimits, getTrustedClientIp, rateLimitKey } from '@/server/rateLimit';
import { handleError, successResponse } from '@/server/middleware';

const VerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  token: z.string().min(20).max(200),
});

export async function GET(req: NextRequest) {
  const email = req.nextUrl.searchParams.get('email') || '';
  const token = req.nextUrl.searchParams.get('token') || '';
  const locale = req.nextUrl.searchParams.get('lang') === 'en' ? 'en' : 'fa';
  const destination = new URL(`/${locale}/auth/verify-email`, req.url);
  if (email && email.length <= 254) destination.searchParams.set('email', email);
  if (token && token.length <= 200) destination.searchParams.set('token', token);
  return NextResponse.redirect(destination, 303);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = VerificationSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'Invalid verification request' }, { status: 400 });

    const limited = await enforceRateLimits([
      { key: rateLimitKey('verify-email-ip', getTrustedClientIp(req)), limit: 20, windowMs: 60 * 60 * 1000 },
      { key: rateLimitKey('verify-email-address', parsed.data.email), limit: 10, windowMs: 60 * 60 * 1000 },
    ]);
    if (limited) return limited;

    const result = await UserService.verifyEmail(parsed.data.email, parsed.data.token);
    return successResponse(result, 'Email verified');
  } catch (error) {
    return handleError(error);
  }
}

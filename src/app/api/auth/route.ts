import { NextRequest, NextResponse } from 'next/server';
import { UserService } from '@/server/services/UserService';
import { RegisterSchema, LoginSchema, RequestOtpSchema, VerifyOtpSchema } from '@/lib/validations';
import { getAuthPayload, handleError, successResponse } from '@/server/middleware';
import { formatZodError } from '@/lib/errors';
import { enforceRateLimits, getTrustedClientIp, rateLimitKey } from '@/server/rateLimit';
import { setSessionCookie } from '@/lib/sessionCookie';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = req.nextUrl.searchParams.get('action');

    if (action === 'resend-verification') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
      const limited = await enforceRateLimits([
        { key: rateLimitKey('verify-email-resend-ip', getTrustedClientIp(req)), limit: 5, windowMs: 60 * 60 * 1000 },
        { key: rateLimitKey('verify-email-resend-address', email), limit: 3, windowMs: 60 * 60 * 1000 },
      ]);
      if (limited) return limited;
      await UserService.resendEmailVerification(email);
      return successResponse({ sent: true }, 'If the account needs verification, an email has been sent');
    }

    if (action === 'verify-email') {
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const token = typeof body.token === 'string' ? body.token : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || token.length < 20 || token.length > 200) {
        return NextResponse.json({ error: 'Invalid verification request' }, { status: 400 });
      }
      const limited = await enforceRateLimits([{ key: rateLimitKey('verify-email-ip', getTrustedClientIp(req)), limit: 20, windowMs: 60 * 60 * 1000 }]);
      if (limited) return limited;
      const result = await UserService.verifyEmail(email, token);
      return successResponse(result, 'Email verified');
    }

    if (action === 'register') {
      const result = RegisterSchema.safeParse(body);
      if (!result.success) {
        const errors = formatZodError(result.error);
        return NextResponse.json(
          { error: 'Validation failed', errors },
          { status: 400 }
        );
      }

      const limited = await enforceRateLimits([{
        key: rateLimitKey('auth-register-ip', getTrustedClientIp(req)), limit: 10, windowMs: 60 * 60 * 1000,
      }]);
      if (limited) return limited;

      const { user, token } = await UserService.register(result.data);
      return successResponse({ user: { ...user, isAdmin: user.role === 'ADMIN' }, token }, 'User registered successfully', 201);
    }

    if (action === 'login') {
      const result = LoginSchema.safeParse(body);
      if (!result.success) {
        const errors = formatZodError(result.error);
        return NextResponse.json(
          { error: 'Validation failed', errors },
          { status: 400 }
        );
      }

      const ip = getTrustedClientIp(req);
      const limited = await enforceRateLimits([
        { key: rateLimitKey('auth-login-ip', ip), limit: 20, windowMs: 15 * 60 * 1000 },
        { key: rateLimitKey('auth-login-email', result.data.email), limit: 10, windowMs: 15 * 60 * 1000 },
      ]);
      if (limited) return limited;

      const { user, token } = await UserService.login(result.data);
      return setSessionCookie(successResponse({ user: { ...user, isAdmin: user.role === 'ADMIN' } }, 'Logged in successfully'), token);
    }

    if (action === 'request-otp') {
      const result = RequestOtpSchema.safeParse(body);
      if (!result.success) {
        const errors = formatZodError(result.error);
        return NextResponse.json(
          { error: 'Validation failed', errors },
          { status: 400 }
        );
      }

      const ip = getTrustedClientIp(req);
      const phone = result.data.phone.trim();
      const limited = await enforceRateLimits([
        { key: rateLimitKey('otp-request-ip', ip), limit: 20, windowMs: 60 * 60 * 1000 },
        { key: rateLimitKey('otp-request-phone', phone), limit: 5, windowMs: 60 * 60 * 1000 },
        { key: rateLimitKey('otp-request-phone-daily', phone), limit: 10, windowMs: 24 * 60 * 60 * 1000 },
      ]);
      if (limited) return limited;

      let userId: string | undefined;
      try {
        userId = getAuthPayload(req).userId;
      } catch {
        userId = undefined;
      }

      const otp = await UserService.requestOtp(result.data, userId);
      return successResponse({ otp }, 'OTP code sent');
    }

    if (action === 'verify-otp') {
      const result = VerifyOtpSchema.safeParse(body);
      if (!result.success) {
        const errors = formatZodError(result.error);
        return NextResponse.json(
          { error: 'Validation failed', errors },
          { status: 400 }
        );
      }

      const ip = getTrustedClientIp(req);
      const phone = result.data.phone.trim();
      const limited = await enforceRateLimits([
        { key: rateLimitKey('otp-verify-ip', ip), limit: 30, windowMs: 15 * 60 * 1000 },
        { key: rateLimitKey('otp-verify-phone', phone), limit: 10, windowMs: 15 * 60 * 1000 },
      ]);
      if (limited) return limited;

      let userId: string | undefined;
      try {
        userId = getAuthPayload(req).userId;
      } catch {
        userId = undefined;
      }

      const { user, token } = await UserService.verifyOtp(result.data, userId);
      return setSessionCookie(successResponse({ user: { ...user, isAdmin: user.role === 'ADMIN' } }, 'OTP verified'), token);
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error) {
    return handleError(error);
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { ForbiddenError, UnauthorizedError } from '@/lib/errors';
import { LogService } from '@/server/services/LogService';
import { SESSION_COOKIE_NAME } from '@/lib/sessionCookie';

function requestToken(req: NextRequest) {
  return req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
    || req.cookies.get(SESSION_COOKIE_NAME)?.value
    || null;
}

function assertSameOriginForCookieMutation(req: NextRequest) {
  if (!req.cookies.has(SESSION_COOKIE_NAME) || ['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) return;
  let originHeader = req.headers.get('origin') || '';
  if (!originHeader && req.headers.get('referer')) {
    try { originHeader = new URL(req.headers.get('referer')!).origin; } catch { originHeader = ''; }
  }
  const requestHost = req.headers.get('host');
  let originHost = '';
  try { originHost = new URL(originHeader).host; } catch { /* Missing or malformed origin is rejected below. */ }
  if (!requestHost || !originHost || originHost.toLowerCase() !== requestHost.toLowerCase()) {
    throw new ForbiddenError('درخواست بین‌سایتی مجاز نیست');
  }
}

export interface AuthRequest extends NextRequest {
  user?: { userId: string; email: string };
}

export async function withAuth(req: NextRequest) {
  try {
    const token = requestToken(req);

    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized: No token provided' },
        { status: 401 }
      );
    }

    assertSameOriginForCookieMutation(req);
    const payload = verifyToken(token);

    if (!payload) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid token' },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id: payload.userId }, select: { tokenVersion: true } });
    if (!user || payload.tokenVersion !== user.tokenVersion) {
      return NextResponse.json({ error: 'Unauthorized: Session expired' }, { status: 401 });
    }

    // Attach user to request
    (req as any).user = payload;

    return null; // Continue to next handler
  } catch (error) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }
}

export function unauthorized(message = 'Unauthorized') {
  return NextResponse.json({ error: message, code: 'UNAUTHORIZED' }, { status: 401 });
}

export function forbidden(message = 'Forbidden') {
  return NextResponse.json({ error: message, code: 'FORBIDDEN' }, { status: 403 });
}

export function getAuthPayload(req: NextRequest) {
  assertSameOriginForCookieMutation(req);
  const token = requestToken(req);
  if (!token) throw new UnauthorizedError('Unauthorized: No token provided');

  const payload = verifyToken(token);
  if (!payload) throw new UnauthorizedError('Unauthorized: Invalid token');

  return payload;
}

export async function getOptionalAuthPayload(req: NextRequest) {
  const token = requestToken(req);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;
  const user = await prisma.user.findUnique({ where: { id: payload.userId }, select: { tokenVersion: true } });
  return user && user.tokenVersion === payload.tokenVersion ? payload : null;
}

export async function requireAuth(req: NextRequest) {
  const payload = getAuthPayload(req);
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      email: true,
      name: true,
      verified: true,
      role: true,
      tokenVersion: true,
    },
  });

  if (!user) throw new UnauthorizedError('Unauthorized: User not found');
  if (payload.tokenVersion !== user.tokenVersion) throw new UnauthorizedError('Unauthorized: Session expired');

  return { payload, user };
}

export async function requireAdmin(req: NextRequest) {
  const auth = await requireAuth(req);

  if (auth.user.role !== 'ADMIN') {
    throw new ForbiddenError('Admin access required');
  }

  return auth;
}

export function isAdminEmail(email?: string | null, verified = false) {
  if (!email || !verified) return false;

  const allowlist = (process.env.ADMIN_EMAILS || process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  return allowlist.includes(email.toLowerCase());
}

export async function handleError(error: any) {
  console.error('API Error:', error);

  const statusCode = error?.statusCode && error?.code ? error.statusCode : 500;
  await LogService.log({
    level: statusCode >= 500 ? 'error' : 'warn',
    source: 'server',
    message: error?.message || 'Internal server error',
    stack: error instanceof Error ? error.stack : undefined,
    statusCode,
    code: error?.code,
  });

  if (error.statusCode && error.code) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        ...(error.errors && { errors: error.errors }),
      },
      { status: error.statusCode }
    );
  }

  return NextResponse.json(
    { error: 'Internal server error' },
    { status: 500 }
  );
}

export function successResponse(data: any, message?: string, status = 200) {
  return NextResponse.json(
    {
      success: true,
      data,
      ...(message && { message }),
    },
    { status }
  );
}

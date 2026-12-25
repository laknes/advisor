import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/nextAuth';
import { prisma } from '@/lib/db';
import { createToken } from '@/lib/auth';
import { setSessionCookie } from '@/lib/sessionCookie';
import { syncAdminRole } from '@/lib/adminAuth';

export async function GET(req: NextRequest) {
  const nextPath = req.nextUrl.searchParams.get('next') || '/';
  const safePath = nextPath.startsWith('/') && !nextPath.startsWith('//') && !nextPath.includes('\\')
    ? nextPath : '/';
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.trim().toLowerCase();
  if (!email) return NextResponse.redirect(new URL('/en/auth/login', req.url));

  await syncAdminRole(email, true);
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, verified: true, role: true } });
  if (!user?.verified) return NextResponse.redirect(new URL('/en/auth/login?verification=required', req.url));

  const token = await createToken(user.id, user.email);
  const locale = safePath.match(/^\/(en|fa)(?:\/|$)/)?.[1] || 'en';
  const destination = user.role === 'ADMIN' ? `/${locale}/admin` : safePath;
  return setSessionCookie(NextResponse.redirect(new URL(destination, req.url)), token);
}

import { AdminSidebar } from '@/components/AdminSidebar';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { SESSION_COOKIE_NAME } from '@/lib/sessionCookie';

export default async function AdminLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const [{ lang }, cookieStore] = await Promise.all([params, cookies()]);
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = token ? verifyToken(token) : null;
  if (!payload) redirect(`/${lang}/auth/login`);

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { role: true, tokenVersion: true },
  });
  if (!user || user.role !== 'ADMIN' || payload.tokenVersion !== user.tokenVersion) {
    redirect(`/${lang}/dashboard`);
  }

  return (
    <div className="admin-shell">
      <AdminSidebar />
      <div className="admin-shell-content">{children}</div>
    </div>
  );
}

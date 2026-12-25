import { prisma } from '@/lib/db';

export function isAdminEmail(email?: string | null, verified = false) {
  if (!email || !verified) return false;

  const allowlist = (process.env.ADMIN_EMAILS || process.env.ADMIN_EMAIL || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

  return allowlist.includes(email.trim().toLowerCase());
}

export async function syncAdminRole(email: string, verified: boolean) {
  if (!isAdminEmail(email, verified)) return null;

  return prisma.user.update({
    where: { email: email.trim().toLowerCase() },
    data: { role: 'ADMIN' },
    select: { id: true, role: true },
  });
}

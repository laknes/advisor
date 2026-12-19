import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { prisma } from '@/lib/db';

const RESET_TTL_MS = 1000 * 60 * 30;

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function createPasswordResetToken(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + RESET_TTL_MS);

  await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.deleteMany({ where: { userId } });
    await tx.passwordResetToken.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    await tx.passwordResetToken.create({ data: { userId, tokenHash, expiresAt } });
  });

  return { token, expiresAt };
}

export async function consumePasswordResetToken(token: string, email: string) {
  if (!token || token.length > 200) return null;

  const tokenHash = hashToken(token);
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, email: true } } },
  });
  if (!record) return null;

  const expected = Buffer.from(record.tokenHash, 'hex');
  const supplied = Buffer.from(tokenHash, 'hex');
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
  if (record.user.email.toLowerCase() !== email.trim().toLowerCase()) return null;

  const now = new Date();
  const consumed = await prisma.passwordResetToken.updateMany({
    where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });
  if (consumed.count !== 1) return null;

  return { userId: record.user.id, email: record.user.email };
}

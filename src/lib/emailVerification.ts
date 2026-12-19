import { createHash, randomBytes } from 'node:crypto';
import { prisma } from '@/lib/db';

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createEmailVerificationToken(userId: string) {
  const token = randomBytes(32).toString('base64url');
  const now = new Date();
  await prisma.emailVerificationToken.updateMany({
    where: { userId, usedAt: null }, data: { usedAt: now },
  });
  await prisma.emailVerificationToken.create({
    data: { userId, tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + TOKEN_TTL_MS) },
  });
  return token;
}

export async function consumeEmailVerificationToken(userId: string, token: string) {
  const now = new Date();
  const tokenHash = hashToken(token);
  const result = await prisma.emailVerificationToken.updateMany({
    where: { userId, tokenHash, usedAt: null, expiresAt: { gt: now } },
    data: { usedAt: now },
  });
  if (result.count !== 1) return false;
  await prisma.user.update({ where: { id: userId }, data: { verified: true } });
  return true;
}

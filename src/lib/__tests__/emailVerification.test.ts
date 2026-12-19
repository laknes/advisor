import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ emailVerificationToken: { updateMany: vi.fn(), create: vi.fn() }, user: { update: vi.fn() } }));
const { emailVerificationToken, user } = db;
vi.mock('@/lib/db', () => ({ prisma: db }));

import { consumeEmailVerificationToken, createEmailVerificationToken } from '@/lib/emailVerification';

describe('email verification tokens', () => {
  beforeEach(() => vi.clearAllMocks());

  it('stores only a SHA-256 token hash and expires the link', async () => {
    emailVerificationToken.create.mockImplementation(async ({ data }) => data);
    const token = await createEmailVerificationToken('user-1');
    expect(token).toHaveLength(43);
    expect(emailVerificationToken.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      userId: 'user-1', tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: expect.any(Date),
    }) });
  });

  it('marks a token used once and activates the matching user', async () => {
    emailVerificationToken.updateMany.mockResolvedValue({ count: 1 });
    user.update.mockResolvedValue({ id: 'user-1' });
    await expect(consumeEmailVerificationToken('user-1', 'opaque-token-value-long-enough')).resolves.toBe(true);
    expect(user.update).toHaveBeenCalledWith({ where: { id: 'user-1' }, data: { verified: true } });
  });

  it('rejects expired, reused, or unknown tokens', async () => {
    emailVerificationToken.updateMany.mockResolvedValue({ count: 0 });
    await expect(consumeEmailVerificationToken('user-1', 'invalid')).resolves.toBe(false);
    expect(user.update).not.toHaveBeenCalled();
  });
});

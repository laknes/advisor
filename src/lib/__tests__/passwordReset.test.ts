import { createHash } from 'crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { txDeleteMany, txCreate, transaction, findUnique, updateMany } = vi.hoisted(() => ({
  txDeleteMany: vi.fn(), txCreate: vi.fn(), transaction: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn(),
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    $transaction: transaction,
    passwordResetToken: { findUnique, updateMany },
  },
}));

import { consumePasswordResetToken, createPasswordResetToken } from '@/lib/passwordReset';

beforeEach(() => {
  vi.clearAllMocks();
  transaction.mockImplementation((callback: (tx: unknown) => Promise<unknown>) => callback({
    passwordResetToken: { deleteMany: txDeleteMany, create: txCreate },
  }));
  updateMany.mockResolvedValue({ count: 1 });
});

describe('persistent password reset tokens', () => {
  it('stores only a SHA-256 hash and returns a random token with a 30 minute expiry', async () => {
    const before = Date.now();
    const result = await createPasswordResetToken('user-1');

    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(result.expiresAt.getTime()).toBeGreaterThanOrEqual(before + 30 * 60 * 1000);
    expect(txDeleteMany).toHaveBeenCalledTimes(2);
    expect(txCreate).toHaveBeenCalledWith({ data: {
      userId: 'user-1',
      tokenHash: createHash('sha256').update(result.token).digest('hex'),
      expiresAt: result.expiresAt,
    } });
  });

  it('consumes a valid token once and compares its hash in constant time', async () => {
    const token = 'random-reset-token';
    const tokenHash = createHash('sha256').update(token).digest('hex');
    findUnique.mockResolvedValue({ id: 'token-1', tokenHash, user: { id: 'user-1', email: 'user@example.com' } });

    const result = await consumePasswordResetToken(token, 'USER@example.com');

    expect(result).toEqual({ userId: 'user-1', email: 'user@example.com' });
    expect(updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'token-1', usedAt: null }) }));
    updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(consumePasswordResetToken(token, 'user@example.com')).resolves.toBeNull();
  });

  it('rejects a token submitted for a different email without consuming it', async () => {
    const token = 'random-reset-token';
    findUnique.mockResolvedValue({ id: 'token-1', tokenHash: createHash('sha256').update(token).digest('hex'), user: { id: 'user-1', email: 'user@example.com' } });

    await expect(consumePasswordResetToken(token, 'other@example.com')).resolves.toBeNull();
    expect(updateMany).not.toHaveBeenCalled();
  });
});

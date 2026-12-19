import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  phoneOtp: { findFirst: vi.fn(), updateMany: vi.fn() },
  user: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
  transaction: vi.fn(),
}));

vi.mock('@/lib/db', () => ({ prisma: { ...db, $transaction: db.transaction } }));
vi.mock('@/lib/auth', () => ({ hashPassword: vi.fn().mockResolvedValue('hash'), createToken: vi.fn().mockReturnValue('token') }));
vi.mock('@/server/services/SettingsService', () => ({ SettingsService: { getSettingsMap: vi.fn().mockResolvedValue({ otp_enabled: true }) } }));
vi.mock('@/server/services/SmsProviderService', () => ({ SmsProviderService: { send: vi.fn() } }));
vi.mock('@/server/rateLimit', () => ({ isRateLimited: vi.fn().mockResolvedValue(false), consumeRateLimit: vi.fn(), rateLimitKey: (s: string, v: string) => `${s}:${v}` }));

import { UserService } from '@/server/services/UserService';

const phone = '09123456789';
const otp = '123456';
const sessionUser = { id: 'user-1', email: 'phone-account@example.test', phone, phoneVerified: true };

describe('OTP phone ownership', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OTP_HASH_SECRET = 'test-secret';
    db.phoneOtp.findFirst.mockResolvedValue({
      id: 'otp-1', phone, codeHash: createHmac('sha256', 'test-secret').update(`${phone}:${otp}`).digest('hex'),
      attempts: 0, maxAttempts: 5, expiresAt: new Date(Date.now() + 60_000),
    });
    db.phoneOtp.updateMany.mockResolvedValue({ count: 1 });
    db.user.findFirst.mockResolvedValue(null);
    db.user.create.mockResolvedValue(sessionUser);
  });

  it('creates a new phone login instead of adopting an unverified account', async () => {
    const result = await UserService.verifyOtp({ phone, code: otp, purpose: 'login' });
    expect(result.user.id).toBe('user-1');
    expect(db.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { phone, phoneVerified: true },
    }));
    expect(db.user.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ phone, phoneVerified: true, email: expect.stringMatching(/^phone-09123456789-.+@otp\.local$/) }),
    }));
  });

  it('releases matching unverified phone claims before linking a verified phone', async () => {
    db.transaction.mockImplementation(async (callback: (tx: unknown) => unknown) => callback({ user: db.user }));
    db.user.update.mockResolvedValue(sessionUser);
    await UserService.verifyOtp({ phone, code: otp, purpose: 'verify_phone' }, 'user-1');
    expect(db.user.updateMany).toHaveBeenCalledWith({
      where: { phone, phoneVerified: false, id: { not: 'user-1' } }, data: { phone: null },
    });
    expect(db.user.update).toHaveBeenCalledWith(expect.objectContaining({ data: { phone, phoneVerified: true } }));
  });

  it('forces all existing sessions to expire by increasing tokenVersion', async () => {
    db.user.updateMany.mockResolvedValue({ count: 1 });
    await expect(UserService.forceLogout('user-1')).resolves.toEqual({ success: true });
    expect(db.user.updateMany).toHaveBeenCalledWith({ where: { id: 'user-1' }, data: { tokenVersion: { increment: 1 } } });
  });
});

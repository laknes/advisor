import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ user: { findUnique: vi.fn() } }));
const auth = vi.hoisted(() => ({
  comparePassword: vi.fn(), hashPassword: vi.fn(), createToken: vi.fn(), DUMMY_PASSWORD_HASH: '$2a$10$dummy-hash-for-tests',
}));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/auth', () => auth);
vi.mock('@/server/services/SettingsService', () => ({ SettingsService: {} }));
vi.mock('@/server/services/SmsProviderService', () => ({ SmsProviderService: {} }));
vi.mock('@/lib/passwordReset', () => ({}));
vi.mock('@/lib/emailVerification', () => ({}));
vi.mock('@/server/services/EmailProviderService', () => ({ EmailProviderService: {} }));
vi.mock('@/server/rateLimit', () => ({}));

import { UserService } from '@/server/services/UserService';

describe('password login timing', () => {
  beforeEach(() => vi.clearAllMocks());

  it('runs bcrypt against a dummy hash when the account does not exist', async () => {
    db.user.findUnique.mockResolvedValueOnce(null);
    auth.comparePassword.mockResolvedValueOnce(false);
    await expect(UserService.login({ email: 'missing@example.com', password: 'wrong-password' })).rejects.toMatchObject({
      statusCode: 401,
      message: 'نام کاربری یا رمز عبور اشتباه است',
    });
    expect(auth.comparePassword).toHaveBeenCalledWith('wrong-password', auth.DUMMY_PASSWORD_HASH);
  });

  it('uses the same generic error for an incorrect password', async () => {
    db.user.findUnique.mockResolvedValueOnce({
      id: 'user-1', email: 'known@example.com', name: null, password: 'stored-hash', avatar: null,
      phone: null, phoneVerified: false, country: null, verified: true, role: 'USER',
    });
    auth.comparePassword.mockResolvedValueOnce(false);
    await expect(UserService.login({ email: 'known@example.com', password: 'wrong-password' })).rejects.toMatchObject({
      statusCode: 401,
      message: 'نام کاربری یا رمز عبور اشتباه است',
    });
    expect(auth.comparePassword).toHaveBeenCalledWith('wrong-password', 'stored-hash');
  });
});

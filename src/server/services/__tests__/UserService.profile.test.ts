import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ user: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn() } }));
vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/auth', () => ({ hashPassword: vi.fn(), comparePassword: vi.fn(), createToken: vi.fn() }));
vi.mock('@/server/services/SettingsService', () => ({ SettingsService: {} }));
vi.mock('@/server/services/SmsProviderService', () => ({ SmsProviderService: {} }));
vi.mock('@/lib/passwordReset', () => ({}));
vi.mock('@/lib/emailVerification', () => ({}));
vi.mock('@/server/services/EmailProviderService', () => ({ EmailProviderService: {} }));
vi.mock('@/server/rateLimit', () => ({}));

import { UpdateProfileSchema, type UpdateProfileInput } from '@/lib/validations';
import { UserService } from '@/server/services/UserService';

describe('user profile protections', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.user.findUnique.mockResolvedValue({ phone: null, nationalId: null, birthDate: null, address: null, identityStatus: 'incomplete' });
    db.user.findFirst.mockResolvedValue(null);
    db.user.update.mockResolvedValue({ id: 'user-1' });
  });

  it('requires HTTPS avatars and rejects protected profile fields at the API schema', () => {
    expect(UpdateProfileSchema.safeParse({ name: 'Test User', avatar: 'http://example.com/avatar.png' }).success).toBe(false);
    expect(UpdateProfileSchema.safeParse({ name: 'Test User', verified: true }).success).toBe(false);
  });

  it('normalizes phone and official ID digits while ignoring protected runtime fields', async () => {
    const forged = {
      name: ' Test User ', phone: '۰۹۱۲۳۴۵۶۷۸۹', nationalId: '۱۲۳-۴۵۶ ۷۸۹۰',
      verified: true, phoneVerified: true, identityStatus: 'verified', role: 'ADMIN',
    } as unknown as UpdateProfileInput;
    await UserService.updateProfile('user-1', forged);
    const updateData = db.user.update.mock.calls[0][0].data;
    expect(updateData).toMatchObject({ name: 'Test User', phone: '09123456789', nationalId: '1234567890', phoneVerified: false });
    expect(updateData).not.toHaveProperty('verified');
    expect(updateData).not.toHaveProperty('identityStatus', 'verified');
    expect(updateData).not.toHaveProperty('role');
  });

  it('rejects insecure avatar URLs even when the service is called directly', async () => {
    await expect(UserService.updateProfile('user-1', { avatar: 'http://example.com/avatar.png' }))
      .rejects.toMatchObject({ code: 'INVALID_AVATAR_URL' });
    expect(db.user.update).not.toHaveBeenCalled();
  });
});

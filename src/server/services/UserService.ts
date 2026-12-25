import { prisma } from '@/lib/db';
import { createHash, createHmac, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import { hashPassword, comparePassword, createToken, DUMMY_PASSWORD_HASH } from '@/lib/auth';
import { AppError, ConflictError, NotFoundError, UnauthorizedError } from '@/lib/errors';
import type { RegisterInput, LoginInput, RequestOtpInput, UpdateProfileInput, VerifyOtpInput, RequestPasswordResetInput, ResetPasswordInput } from '@/lib/validations';
import { SettingsService } from './SettingsService';
import { SmsProviderService } from './SmsProviderService';
import { createPasswordResetToken, consumePasswordResetToken } from '@/lib/passwordReset';
import { EmailProviderService } from './EmailProviderService';
import { consumeEmailVerificationToken, createEmailVerificationToken } from '@/lib/emailVerification';
import { consumeRateLimit, isRateLimited, rateLimitKey } from '@/server/rateLimit';
import { syncAdminRole } from '@/lib/adminAuth';

function normalizePhone(phone: string) {
  const normalized = phone
    .trim()
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[()\s-]/g, '')
    .replace(/[^\d+]/g, '');

  if (!normalized) return '';

  if (normalized.startsWith('0098')) {
    return `0${normalized.slice(4).replace(/\D/g, '')}`;
  }

  if (normalized.startsWith('+98')) {
    return `0${normalized.slice(3).replace(/\D/g, '')}`;
  }

  const digitsOnly = normalized.replace(/\D/g, '');
  if (digitsOnly.startsWith('98') && digitsOnly.length === 12) {
    return `0${digitsOnly.slice(2)}`;
  }

  if (digitsOnly.length === 10 && digitsOnly.startsWith('9')) {
    return `0${digitsOnly}`;
  }

  if (normalized.startsWith('+')) {
    return `+${digitsOnly}`;
  }

  return digitsOnly;
}

function normalizeNationalId(value: string) {
  return value
    .trim()
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[\s-]+/g, '')
    .toUpperCase();
}

function hashOtp(phone: string, code: string) {
  const secret = process.env.OTP_HASH_SECRET;
  if (!secret) throw new Error('OTP_HASH_SECRET is required to issue or verify OTP codes.');
  return createHmac('sha256', secret).update(`${phone}:${code}`).digest('hex');
}

function safeEqualHex(left: string, right: string) {
  const leftBuffer = Buffer.from(left, 'hex');
  const rightBuffer = Buffer.from(right, 'hex');
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function settingNumber(settings: Record<string, unknown>, key: string, fallback: number) {
  const value = Number(settings[key]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function settingBoolean(settings: Record<string, unknown>, key: string, fallback: boolean) {
  if (typeof settings[key] === 'boolean') return settings[key] as boolean;
  if (settings[key] === 'true') return true;
  if (settings[key] === 'false') return false;
  return fallback;
}

const userSessionSelect = {
  id: true,
  email: true,
  name: true,
  avatar: true,
  phone: true,
  phoneVerified: true,
  country: true,
  verified: true,
  role: true,
} as const;

export class UserService {
  /**
   * Register new user
   */
  static async register(input: RegisterInput) {
    const email = input.email.trim().toLowerCase();
    const { password, name, country } = input;

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictError('User with this email already exists');
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        country,
        verified: false,
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        phone: true,
        phoneVerified: true,
        country: true,
        role: true,
        createdAt: true,
      },
    });

    const verificationToken = await createEmailVerificationToken(user.id);
    await EmailProviderService.sendEmailVerification({ to: user.email, name: user.name, token: verificationToken });
    return { user, token: null };
  }

  /**
   * Login user
   */
  static async login(input: LoginInput) {
    const email = input.email.trim().toLowerCase();
    const { password } = input;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        password: true,
        avatar: true,
        phone: true,
        phoneVerified: true,
        country: true,
        verified: true,
        role: true,
      },
    });

    if (!user) {
      await comparePassword(password, DUMMY_PASSWORD_HASH);
      throw new UnauthorizedError('نام کاربری یا رمز عبور اشتباه است');
    }

    // Compare password
    const isPasswordValid = await comparePassword(password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedError('نام کاربری یا رمز عبور اشتباه است');
    }

    if (!user.verified) throw new AppError('ابتدا ایمیل خود را تأیید کنید', 403, 'EMAIL_NOT_VERIFIED');

    const syncedRole = await syncAdminRole(user.email, user.verified);

    // Create token
    const token = await createToken(user.id, user.email);

    const { password: _, ...userWithoutPassword } = user;
    if (syncedRole) userWithoutPassword.role = syncedRole.role;

    return { user: userWithoutPassword, token };
  }

  static async resendEmailVerification(emailInput: string) {
    const email = emailInput.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, name: true, verified: true } });
    if (user && !user.verified) {
      const token = await createEmailVerificationToken(user.id);
      await EmailProviderService.sendEmailVerification({ to: user.email, name: user.name, token });
    }
    return { success: true };
  }

  static async verifyEmail(emailInput: string, token: string) {
    const email = emailInput.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, verified: true } });
    if (!user || user.verified || !(await consumeEmailVerificationToken(user.id, token))) {
      throw new AppError('پیوند تأیید نامعتبر یا منقضی شده است', 400, 'EMAIL_VERIFICATION_INVALID');
    }
    await syncAdminRole(email, true);
    return { verified: true };
  }

  static async requestOtp(input: RequestOtpInput, userId?: string) {
    const settings = await SettingsService.getSettingsMap(false);
    if (!settingBoolean(settings, 'otp_enabled', true)) {
      throw new AppError('OTP login is disabled', 403, 'OTP_DISABLED');
    }

    const phone = normalizePhone(input.phone);
    if (phone.length < 6) throw new AppError('Invalid phone number', 400, 'INVALID_PHONE');
    if (await isRateLimited(rateLimitKey('otp-verify-failed-phone', phone), 5, 15 * 60 * 1000)) {
      throw new AppError('OTP verification is temporarily locked for this phone number', 429, 'OTP_PHONE_LOCKED');
    }

    const resendSeconds = settingNumber(settings, 'otp_resend_seconds', 60);
    const recentOtp = await prisma.phoneOtp.findFirst({
      where: {
        phone,
        purpose: input.purpose,
        consumedAt: null,
        createdAt: { gt: new Date(Date.now() - resendSeconds * 1000) },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (recentOtp) {
      throw new AppError(`Please wait ${resendSeconds} seconds before requesting another code`, 429, 'OTP_RATE_LIMITED');
    }

    if (input.purpose === 'verify_phone' && !userId) {
      throw new UnauthorizedError('Login is required to verify phone');
    }

    const codeLength = Math.min(Math.max(settingNumber(settings, 'otp_code_length', 6), 4), 10);
    const ttlMinutes = settingNumber(settings, 'otp_ttl_minutes', 5);
    const maxAttempts = Math.min(Math.max(settingNumber(settings, 'otp_max_attempts', 5), 1), 10);
    const min = 10 ** (codeLength - 1);
    const max = 10 ** codeLength;
    const code = String(randomInt(min, max));

    await prisma.phoneOtp.create({
      data: {
        phone,
        purpose: input.purpose,
        userId,
        codeHash: hashOtp(phone, code),
        maxAttempts,
        expiresAt: new Date(Date.now() + ttlMinutes * 60 * 1000),
      },
    });

    await this.sendOtpCode(phone, code, settings);

    return {
      phone,
      expiresInSeconds: ttlMinutes * 60,
      resendAfterSeconds: resendSeconds,
      ...(settingBoolean(settings, 'otp_dev_show_code', process.env.NODE_ENV !== 'production') ? { devCode: code } : {}),
    };
  }

  static async verifyOtp(input: VerifyOtpInput, userId?: string) {
    const settings = await SettingsService.getSettingsMap(false);
    if (!settingBoolean(settings, 'otp_enabled', true)) {
      throw new AppError('OTP login is disabled', 403, 'OTP_DISABLED');
    }

    const phone = normalizePhone(input.phone);
    const code = input.code.trim();
    if (await isRateLimited(rateLimitKey('otp-verify-failed-phone', phone), 5, 15 * 60 * 1000)) {
      throw new AppError('OTP verification is temporarily locked for this phone number', 429, 'OTP_PHONE_LOCKED');
    }
    const otp = await prisma.phoneOtp.findFirst({
      where: {
        phone,
        purpose: input.purpose,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otp || otp.expiresAt < new Date()) {
      throw new AppError('OTP code is expired or invalid', 400, 'OTP_INVALID');
    }

    if (otp.attempts >= otp.maxAttempts) {
      throw new AppError('OTP max attempts exceeded', 429, 'OTP_MAX_ATTEMPTS');
    }

    const isValid = safeEqualHex(otp.codeHash, hashOtp(phone, code));
    if (!isValid) {
      const update = await prisma.phoneOtp.updateMany({
        where: { id: otp.id, attempts: { lt: otp.maxAttempts }, consumedAt: null, expiresAt: { gt: new Date() } },
        data: { attempts: { increment: 1 } },
      });
      await consumeRateLimit({ key: rateLimitKey('otp-verify-failed-phone', phone), limit: 5, windowMs: 15 * 60 * 1000 });
      if (update.count !== 1 || otp.attempts + 1 >= otp.maxAttempts) {
        throw new AppError('OTP max attempts exceeded', 429, 'OTP_MAX_ATTEMPTS');
      }
      throw new AppError('OTP code is invalid', 400, 'OTP_INVALID');
    }

    const consumed = await prisma.phoneOtp.updateMany({
      where: { id: otp.id, codeHash: otp.codeHash, attempts: { lt: otp.maxAttempts }, consumedAt: null, expiresAt: { gt: new Date() } },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1) throw new AppError('OTP code is expired or invalid', 400, 'OTP_INVALID');

    if (input.purpose === 'verify_phone') {
      if (!userId) throw new UnauthorizedError('Login is required to verify phone');
      const linkedUser = await this.findVerifiedUserByPhone(phone);
      if (linkedUser && linkedUser.id !== userId) {
        throw new ConflictError('This phone number is already connected to another user');
      }

      const user = await prisma.$transaction(async (tx) => {
        await tx.user.updateMany({
          where: { phone, phoneVerified: false, id: { not: userId } },
          data: { phone: null },
        });
        return tx.user.update({
          where: { id: userId },
          data: { phone, phoneVerified: true },
          select: userSessionSelect,
        });
      });

      return { user, token: await createToken(user.id, user.email) };
    }

    const user = await this.findOrCreateOtpUser(phone);
    const token = await createToken(user.id, user.email);
    return { user, token };
  }

  private static async findOrCreateOtpUser(phone: string) {
    const verifiedUser = await this.findVerifiedUserByPhone(phone);
    if (verifiedUser) return verifiedUser;

    // An unverified phone claim must never grant access to that account.
    const syntheticEmail = `phone-${phone.replace(/[^\d]/g, '') || 'unknown'}-${randomUUID()}@otp.local`;
    return prisma.user.create({
      data: {
        email: syntheticEmail,
        password: await hashPassword(createHash('sha256').update(`${phone}:${Date.now()}`).digest('hex')),
        name: null,
        phone,
        phoneVerified: true,
        verified: true,
      },
      select: userSessionSelect,
    });
  }

  private static async findVerifiedUserByPhone(phone: string) {
    return prisma.user.findFirst({
      where: {
        phone,
        phoneVerified: true,
      },
      orderBy: { updatedAt: 'desc' },
      select: userSessionSelect,
    });
  }

  private static async sendOtpCode(phone: string, code: string, settings: Record<string, unknown>) {
    await SmsProviderService.send(phone, code, settings);
  }

  /**
   * Get user by ID
   */
  static async getUserById(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        phone: true,
        phoneVerified: true,
        country: true,
        verified: true,
        role: true,
        nationalId: true,
        birthDate: true,
        address: true,
        identityStatus: true,
        createdAt: true,
        updatedAt: true,
        subscriptions: {
          where: { isActive: true },
          select: {
            id: true,
            planId: true,
            endDate: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundError('User');
    }

    return user;
  }

  static async getAllUsers() {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        country: true,
        verified: true,
        phoneVerified: true,
        nationalId: true,
        birthDate: true,
        address: true,
        identityStatus: true,
        createdAt: true,
      },
    });

    return users;
  }

  static async requestPasswordReset(input: RequestPasswordResetInput) {
    const email = input.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, name: true },
    });

    if (!user) {
      return {
        message: 'اگر این ایمیل در سیستم ثبت شده باشد، لینک بازیابی رمز عبور برای آن ارسال شده است.',
      };
    }

    const reset = await createPasswordResetToken(user.id);
    await EmailProviderService.sendPasswordReset({
      to: user.email,
      name: user.name,
      token: reset.token,
    });

    if (process.env.NODE_ENV !== 'production' && process.env.DEV_LOG_RESET_TOKEN === 'true') {
      console.info(`[password-reset] ${email} -> ${reset.token}`);
    }

    return {
      message: 'اگر این ایمیل در سیستم ثبت شده باشد، لینک بازیابی رمز عبور برای آن ارسال شده است.',
    };
  }

  static async resetPassword(input: ResetPasswordInput) {
    const email = input.email.trim().toLowerCase();
    const reset = await consumePasswordResetToken(input.token, email);

    if (!reset) {
      throw new AppError('کد بازیابی نامعتبر یا منقضی شده است', 400, 'RESET_TOKEN_INVALID');
    }

    const hashedPassword = await hashPassword(input.password);
    await prisma.user.update({
      where: { id: reset.userId },
      data: { password: hashedPassword, tokenVersion: { increment: 1 } },
    });

    return {
      message: 'رمز عبور با موفقیت تغییر کرد.',
    };
  }

  static async createUser(input: { email: string; password: string; name: string; country?: string; verified?: boolean }) {
    const email = input.email.trim().toLowerCase();
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictError('User with this email already exists');
    }

    const hashedPassword = await hashPassword(input.password);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name: input.name,
        country: input.country,
        verified: input.verified ?? false,
      },
      select: {
        id: true,
        email: true,
        name: true,
        country: true,
        verified: true,
        createdAt: true,
      },
    });

    return user;
  }

  static async updateUser(userId: string, input: {
    name?: string;
    email?: string;
    phone?: string;
    country?: string;
    verified?: boolean;
    phoneVerified?: boolean;
    nationalId?: string;
    birthDate?: Date;
    address?: string;
    identityStatus?: string;
  }) {
    const normalizedInput = { ...input, ...(input.email ? { email: input.email.trim().toLowerCase() } : {}) };
    const user = await prisma.user.update({
      where: { id: userId },
      data: normalizedInput,
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        country: true,
        verified: true,
        phoneVerified: true,
        nationalId: true,
        birthDate: true,
        address: true,
        identityStatus: true,
        updatedAt: true,
      },
    });

    return user;
  }

  static async deleteUser(userId: string) {
    await prisma.user.delete({
      where: { id: userId },
    });
  }

  static async forceLogout(userId: string) {
    const result = await prisma.user.updateMany({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
    if (result.count !== 1) throw new NotFoundError('User');
    return { success: true };
  }

  /**
   * Update user profile
   */
  static async updateProfile(userId: string, input: UpdateProfileInput) {
    const normalizedPhone = input.phone !== undefined && input.phone.trim() ? normalizePhone(input.phone) : input.phone;
    if (normalizedPhone && normalizedPhone.length < 6) throw new AppError('شماره موبایل معتبر نیست', 400, 'INVALID_PHONE');
    if (input.avatar !== undefined) {
      let avatarUrl: URL;
      try { avatarUrl = new URL(input.avatar); } catch { throw new AppError('نشانی تصویر معتبر نیست', 400, 'INVALID_AVATAR_URL'); }
      if (avatarUrl.protocol !== 'https:') throw new AppError('نشانی تصویر باید HTTPS باشد', 400, 'INVALID_AVATAR_URL');
    }
    const normalizedNationalId = input.nationalId === undefined ? undefined : normalizeNationalId(input.nationalId);
    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        phone: true,
        nationalId: true,
        birthDate: true,
        address: true,
        identityStatus: true,
      },
    });

    if (!existing) throw new NotFoundError('User');

    if (normalizedPhone && normalizedPhone !== existing.phone) {
      const linkedUser = await this.findVerifiedUserByPhone(normalizedPhone);
      if (linkedUser && linkedUser.id !== userId) {
        throw new ConflictError('This phone number is already connected to another user');
      }
    }

    const nextIdentity = {
      phone: normalizedPhone ?? existing.phone,
      nationalId: normalizedNationalId ?? existing.nationalId,
      birthDate: input.birthDate ?? existing.birthDate,
      address: input.address ?? existing.address,
    };

    const identityStatus =
      nextIdentity.phone && nextIdentity.nationalId && nextIdentity.birthDate && nextIdentity.address && existing.identityStatus !== 'verified'
        ? 'pending'
        : undefined;

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.name !== undefined && { name: input.name.trim() }),
        ...(input.avatar !== undefined && { avatar: input.avatar }),
        ...(input.country !== undefined && { country: input.country.trim() }),
        ...(input.address !== undefined && { address: input.address.trim() }),
        ...(input.birthDate !== undefined && { birthDate: input.birthDate }),
        ...(normalizedNationalId !== undefined && { nationalId: normalizedNationalId }),
        ...(normalizedPhone !== undefined && { phone: normalizedPhone }),
        ...(normalizedPhone !== undefined && normalizedPhone !== existing.phone && { phoneVerified: false }),
        ...(identityStatus && { identityStatus }),
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatar: true,
        phone: true,
        phoneVerified: true,
        country: true,
        verified: true,
        nationalId: true,
        birthDate: true,
        address: true,
        identityStatus: true,
      },
    });

    return user;
  }

  static async getSubscriptionEligibility(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        verified: true,
        phone: true,
        phoneVerified: true,
        nationalId: true,
        birthDate: true,
        address: true,
        identityStatus: true,
      },
    });

    if (!user) throw new NotFoundError('User');

    const missing: string[] = [];
    if (!user.verified) missing.push('email');
    if (!user.phone) missing.push('phone');
    if (!user.phoneVerified) missing.push('phoneVerification');
    if (!user.nationalId) missing.push('nationalId');
    if (!user.birthDate) missing.push('birthDate');
    if (!user.address) missing.push('address');
    if (user.identityStatus !== 'verified') missing.push('identityVerification');

    return {
      eligible: missing.length === 0,
      missing,
      user,
    };
  }
}

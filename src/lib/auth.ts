import jwt from 'jsonwebtoken';
import bcryptjs from 'bcryptjs';
import { prisma } from '@/lib/db';

const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev-only-secret-key');
const isProductionBuild = process.env.NEXT_PHASE === 'phase-production-build';
if (process.env.NODE_ENV === 'production' && !isProductionBuild && !JWT_SECRET) {
  throw new Error('JWT_SECRET is required in production. Set it before starting the application.');
}
const JWT_EXPIRY = process.env.JWT_EXPIRY || '12h';
export const DUMMY_PASSWORD_HASH = '$2a$10$KOlre4.mlxfPxExGYqSpjuUDx/8.53qGL0RAV4rHQN70ID13foV8O';

export interface JWTPayload {
  userId: string;
  email: string;
  tokenVersion: number;
  iat?: number;
  exp?: number;
}

/**
 * Create JWT token
 */
export async function createToken(userId: string, email: string): Promise<string> {
  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET is required');
  }

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { tokenVersion: true } });
  if (!user) throw new Error('Cannot create a token for a missing user.');

  const payload: JWTPayload = {
    userId,
    email,
    tokenVersion: user.tokenVersion,
  };

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRY as any,
    algorithm: 'HS256',
  });
}

/**
 * Verify JWT token
 */
export function verifyToken(token: string): JWTPayload | null {
  try {
    if (!JWT_SECRET) {
      return null;
    }
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
    });
    return decoded as JWTPayload;
  } catch (error) {
    return null;
  }
}

/**
 * Hash password
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcryptjs.genSalt(10);
  return bcryptjs.hash(password, salt);
}

/**
 * Compare password
 */
export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcryptjs.compare(password, hash);
}

/**
 * Get token from request
 */
export function getTokenFromRequest(authHeader?: string): string | null {
  if (!authHeader) return null;

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}

import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

type BucketRow = { count: number; windowStart: Date };
export type RateLimitRule = { key: string; limit: number; windowMs: number };

let callsSinceCleanup = 0;

export function getTrustedClientIp(req: NextRequest) {
  const trustedProxyCount = Number.parseInt(process.env.TRUSTED_PROXY_COUNT || '1', 10);
  if (!Number.isInteger(trustedProxyCount) || trustedProxyCount < 1) return 'unknown';

  const forwarded = req.headers.get('x-forwarded-for')?.split(',').map((part) => part.trim()).filter(Boolean) || [];
  if (forwarded.length === 1) return forwarded[0];
  if (forwarded.length > trustedProxyCount) {
    const clientIndex = Math.max(0, forwarded.length - trustedProxyCount);
    return forwarded[clientIndex] || 'unknown';
  }

  return 'unknown';
}

export async function consumeRateLimit(rule: RateLimitRule) {
  const now = new Date();
  const cutoff = new Date(now.getTime() - rule.windowMs);
  const key = createHash('sha256').update(rule.key).digest('hex');
  const rows = await prisma.$queryRaw<BucketRow[]>`
    INSERT INTO "rate_limit_buckets" ("key", "windowStart", "count", "updatedAt")
    VALUES (${key}, ${now}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "rate_limit_buckets"."windowStart" <= ${cutoff} THEN 1 ELSE "rate_limit_buckets"."count" + 1 END,
      "windowStart" = CASE WHEN "rate_limit_buckets"."windowStart" <= ${cutoff} THEN ${now} ELSE "rate_limit_buckets"."windowStart" END,
      "updatedAt" = ${now}
    RETURNING "count", "windowStart"
  `;

  callsSinceCleanup += 1;
  if (callsSinceCleanup >= 100) {
    callsSinceCleanup = 0;
    await prisma.rateLimitBucket.deleteMany({ where: { windowStart: { lt: new Date(now.getTime() - 48 * 60 * 60 * 1000) } } });
  }

  const bucket = rows[0];
  if (!bucket || bucket.count <= rule.limit) return { allowed: true, retryAfterSeconds: 0 };
  const retryAfterSeconds = Math.max(1, Math.ceil((bucket.windowStart.getTime() + rule.windowMs - now.getTime()) / 1000));
  return { allowed: false, retryAfterSeconds };
}

export async function isRateLimited(key: string, limit: number, windowMs: number) {
  const hashedKey = createHash('sha256').update(key).digest('hex');
  const rows = await prisma.$queryRaw<BucketRow[]>`
    SELECT "count", "windowStart" FROM "rate_limit_buckets" WHERE "key" = ${hashedKey}
  `;
  const bucket = rows[0];
  return Boolean(bucket && bucket.windowStart.getTime() + windowMs > Date.now() && bucket.count >= limit);
}

export async function enforceRateLimits(rules: RateLimitRule[]) {
  for (const rule of rules) {
    const result = await consumeRateLimit(rule);
    if (!result.allowed) {
      return NextResponse.json(
        { error: 'تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.', code: 'RATE_LIMITED' },
        { status: 429, headers: { 'Retry-After': String(result.retryAfterSeconds) } },
      );
    }
  }
  return null;
}

export function rateLimitKey(scope: string, value: string) {
  return `${scope}:${value.trim().toLowerCase() || 'unknown'}`;
}

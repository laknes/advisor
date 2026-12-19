import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();

  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      {
        success: false,
        data: {
          connected: false,
          latencyMs: 0,
        },
        error: 'DATABASE_URL is not configured',
      },
      { status: 503 },
    );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json({
      success: true,
      data: {
        connected: true,
        latencyMs: Date.now() - startedAt,
      },
    });
  } catch {
    console.error('Database health check failed');

    return NextResponse.json(
      {
        success: false,
        data: {
          connected: false,
          latencyMs: Date.now() - startedAt,
        },
        error: 'Database connection failed',
      },
      { status: 503 },
    );
  }
}

import { NextResponse } from 'next/server';
import { clearSessionCookie } from '@/lib/sessionCookie';

export async function POST() {
  return clearSessionCookie(NextResponse.json({ success: true }));
}

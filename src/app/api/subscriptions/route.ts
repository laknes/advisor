import { NextRequest, NextResponse } from 'next/server';
import { SubscriptionService } from '@/server/services/SubscriptionService';
import { handleError, requireAuth, successResponse } from '@/server/middleware';

export async function GET(req: NextRequest) {
  try {
    const { user } = await requireAuth(req);
    const subscriptions = await SubscriptionService.getUserSubscriptions(user.id);
    return successResponse({ subscriptions });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth(req);
    return NextResponse.json(
      { error: 'پرداخت آنلاین موقتاً در دسترس نیست. تا زمان تکمیل و تایید درگاه، اشتراک جدید فعال نمی‌شود.', code: 'PAYMENT_UNAVAILABLE' },
      { status: 503 },
    );
  } catch (error) {
    return handleError(error);
  }
}

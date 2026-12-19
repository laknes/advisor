import { NextRequest } from 'next/server';
import { handleError, requireAdmin, successResponse } from '@/server/middleware';
import { UserService } from '@/server/services/UserService';

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(req);
    const { id } = await params;
    await UserService.forceLogout(id);
    return successResponse({ invalidated: true }, 'Sessions invalidated');
  } catch (error) {
    return handleError(error);
  }
}

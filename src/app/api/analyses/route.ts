import { NextRequest } from 'next/server';
import { AnalysisService } from '@/server/services/AnalysisService';
import { CreateAnalysisSchema } from '@/lib/validations';
import { handleError, requireAdmin, successResponse } from '@/server/middleware';
import { formatZodError } from '@/lib/errors';
import { verifyToken } from '@/lib/auth';
import { z } from 'zod';

const PaginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

const tokenFromRequest = (req: NextRequest) => {
  const authorization = req.headers.get('authorization');
  const bearer = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  return bearer || req.cookies.get('portfolio_advisor_token')?.value || '';
};

export async function GET(req: NextRequest) {
  try {
    const marketId = req.nextUrl.searchParams.get('marketId');
    const timeframe = req.nextUrl.searchParams.get('timeframe');
    const analysisType = req.nextUrl.searchParams.get('type');
    const pagination = PaginationSchema.safeParse({
      limit: req.nextUrl.searchParams.get('limit') ?? undefined,
      offset: req.nextUrl.searchParams.get('offset') ?? undefined,
    });
    if (!pagination.success) return Response.json({ error: 'Invalid pagination parameters' }, { status: 400 });
    const { limit, offset } = pagination.data;
    const token = tokenFromRequest(req);
    const userId = token ? verifyToken(token)?.userId : undefined;

    if (marketId) {
      const analyses = await AnalysisService.getAnalysesByMarket(
        marketId,
        timeframe || undefined,
        analysisType || undefined,
        userId,
      );
      return successResponse({ analyses });
    }

    const result = await AnalysisService.getAllAnalyses(limit, offset, userId);
    return successResponse(result);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAdmin(req);

    const body = await req.json();
    const result = CreateAnalysisSchema.safeParse(body);

    if (!result.success) {
      const errors = formatZodError(result.error);
      return new Response(
        JSON.stringify({ error: 'Validation failed', errors }),
        { status: 400 }
      );
    }

    const analysis = await AnalysisService.createAnalysis(result.data);
    return successResponse({ analysis }, 'Analysis created successfully', 201);
  } catch (error) {
    return handleError(error);
  }
}

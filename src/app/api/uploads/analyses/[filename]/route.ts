import { readFile } from 'fs/promises';
import path from 'path';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db';
import { verifyToken } from '@/lib/auth';
import { AnalysisService } from '@/server/services/AnalysisService';
import { requireAdmin } from '@/server/middleware';
import { getUploadRoot } from '@/lib/uploadStorage';

const contentTypes: Record<string, string> = {
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mov': 'video/quicktime',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webm': 'video/webm',
};

function safeFilename(value: string) {
  return path.basename(value);
}

async function readUpload(filename: string) {
  const safeName = safeFilename(filename);
  const candidates = [
    path.join(getUploadRoot(), 'analyses', safeName),
    path.join(process.cwd(), 'public', 'uploads', 'analyses', safeName),
    path.join(process.cwd(), 'uploads', 'analyses', safeName),
  ];

  for (const candidate of candidates) {
    try {
      return await readFile(candidate);
    } catch {
      // Try the next storage location.
    }
  }

  return null;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ filename: string }> },
) {
  const { filename } = await params;
  const safeName = safeFilename(filename);
  const media = await prisma.analysis.findFirst({
    where: { mediaUrl: { contains: safeName } },
    select: { id: true, mediaUrl: true },
  });
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
    || req.cookies.get('portfolio_advisor_token')?.value;
  const userId = token ? verifyToken(token)?.userId : undefined;

  if (media) {
    if (!media.mediaUrl?.endsWith(`/api/uploads/analyses/${safeName}`)
      || !await AnalysisService.canAccessAnalysisId(media.id, userId)) {
      return new Response('Not found', { status: 404 });
    }
  } else {
    try {
      await requireAdmin(req);
    } catch {
      return new Response('Not found', { status: 404 });
    }
  }

  const file = await readUpload(filename);

  if (!file) {
    return new Response('Not found', { status: 404 });
  }

  const contentType = contentTypes[path.extname(filename).toLowerCase()] || 'application/octet-stream';

  return new Response(file, {
    headers: {
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Type': contentType,
    },
  });
}

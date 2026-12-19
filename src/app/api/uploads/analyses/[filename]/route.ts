import { access, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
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

const filenamePattern = /^[0-9]+-[0-9a-f-]{36}\.(jpg|png|webp|gif|mp4|webm|mov)$/i;

async function findUpload(filename: string) {
  const candidates = [
    path.join(getUploadRoot(), 'analyses', filename),
    path.join(process.cwd(), 'public', 'uploads', 'analyses', filename),
    path.join(process.cwd(), 'uploads', 'analyses', filename),
  ];

  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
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
  if (!filenamePattern.test(filename)) return new Response('Not found', { status: 404 });
  const safeName = filename;
  const media = await prisma.analysis.findFirst({
    where: { mediaUrl: { endsWith: safeName } },
    select: { id: true, mediaUrl: true, accessLevel: true, isLocked: true },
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

  const filePath = await findUpload(safeName);
  if (!filePath) {
    return new Response('Not found', { status: 404 });
  }

  const fileInfo = await stat(filePath);
  const contentType = contentTypes[path.extname(safeName).toLowerCase()] || 'application/octet-stream';
  const isPublic = Boolean(media && media.accessLevel === 'public' && !media.isLocked);
  const cacheControl = isPublic ? 'public, max-age=31536000, immutable' : 'private, no-store';
  const baseHeaders = {
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheControl,
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
  };

  const range = req.headers.get('range');
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match || (!match[1] && !match[2])) {
      return new Response(null, { status: 416, headers: { ...baseHeaders, 'Content-Range': `bytes */${fileInfo.size}` } });
    }
    const suffixLength = match[1] ? 0 : Number(match[2]);
    const start = match[1] ? Number(match[1]) : Math.max(0, fileInfo.size - suffixLength);
    const requestedEnd = match[2] && match[1] ? Number(match[2]) : fileInfo.size - 1;
    if (start >= fileInfo.size || requestedEnd < start || suffixLength === 0 && !match[1]) {
      return new Response(null, { status: 416, headers: { ...baseHeaders, 'Content-Range': `bytes */${fileInfo.size}` } });
    }
    const end = Math.min(requestedEnd, fileInfo.size - 1);
    const body = Readable.toWeb(createReadStream(filePath, { start, end })) as ReadableStream<Uint8Array>;
    return new Response(body, { status: 206, headers: {
      ...baseHeaders,
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${fileInfo.size}`,
    } });
  }

  const body = Readable.toWeb(createReadStream(filePath)) as ReadableStream<Uint8Array>;

  return new Response(body, { headers: { ...baseHeaders, 'Content-Length': String(fileInfo.size) } });
}

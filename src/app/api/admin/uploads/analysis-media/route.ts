import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { NextRequest } from 'next/server';
import { handleError, requireAdmin, successResponse } from '@/server/middleware';
import { getUploadRoot } from '@/lib/uploadStorage';

const allowedTypes = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
  ['video/mp4', 'mp4'],
  ['video/webm', 'webm'],
  ['video/quicktime', 'mov'],
]);

const maxFileSize = 80 * 1024 * 1024;

const fileSignatures = new Map<string, (bytes: Uint8Array) => boolean>([
  ['image/jpeg', (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff],
  ['image/png', (bytes) => bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47],
  ['image/gif', (bytes) => String.fromCharCode(...bytes.slice(0, 3)) === 'GIF'],
  ['image/webp', (bytes) => String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'],
  ['video/mp4', (bytes) => String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp'],
  ['video/quicktime', (bytes) => String.fromCharCode(...bytes.slice(4, 8)) === 'ftyp'],
  ['video/webm', (bytes) => bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3],
]);

export async function POST(req: NextRequest) {
  try {
    await requireAdmin(req);

    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return Response.json({ error: 'فایل انتخاب نشده است.' }, { status: 400 });
    }

    const extension = allowedTypes.get(file.type);
    if (!extension) {
      return Response.json({ error: 'فقط تصویر یا ویدیوی معتبر قابل آپلود است.' }, { status: 400 });
    }

    if (file.size > maxFileSize) {
      return Response.json({ error: 'حجم فایل نباید بیشتر از ۸۰ مگابایت باشد.' }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const hasValidSignature = fileSignatures.get(file.type)?.(bytes.subarray(0, 12)) ?? false;
    if (!hasValidSignature) {
      return Response.json({ error: 'محتوای فایل با نوع انتخاب‌شده مطابقت ندارد.' }, { status: 400 });
    }

    const uploadDir = path.join(getUploadRoot(), 'analyses');
    await mkdir(uploadDir, { recursive: true });

    const filename = `${Date.now()}-${randomUUID()}.${extension}`;
    await writeFile(path.join(uploadDir, filename), bytes, { flag: 'wx' });

    return successResponse({
      url: `/api/uploads/analyses/${filename}`,
      mediaType: file.type.startsWith('video/') ? 'video' : 'image',
    }, 'Media uploaded successfully', 201);
  } catch (error) {
    return handleError(error);
  }
}

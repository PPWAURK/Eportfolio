import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { photoUploadLocation } from '@/data/photoUploadOptions';
import { isPhotoAdmin } from '@/lib/photoAdmin';
import { createManagedPhoto, photoUploadDirectory } from '@/lib/photoStore';

export const dynamic = 'force-dynamic';

const MAX_FILES = 16;
const MAX_FILE_SIZE = 20 * 1024 * 1024;

const fileExtensions: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function captionFromFile(fileName: string) {
  return path.basename(fileName, path.extname(fileName)).replaceAll(/[-_]+/g, ' ').trim();
}

export async function POST(request: NextRequest) {
  if (!isPhotoAdmin(request)) {
    return NextResponse.json({ error: '需要登录照片管理后台。' }, { status: 401 });
  }

  const formData = await request.formData();
  const location = photoUploadLocation(String(formData.get('location') ?? ''));
  const year = String(formData.get('year') ?? '');
  const requestedCaption = String(formData.get('caption') ?? '').trim();
  const files = formData.getAll('photos').filter((value): value is File => value instanceof File);

  if (!location) return NextResponse.json({ error: '请选择地区。' }, { status: 400 });
  if (!/^\d{4}$/.test(year)) return NextResponse.json({ error: '年份需要是四位数字。' }, { status: 400 });
  if (files.length === 0 || files.length > MAX_FILES) {
    return NextResponse.json({ error: `一次最多上传 ${MAX_FILES} 张照片。` }, { status: 400 });
  }

  const uploadDir = photoUploadDirectory();
  const created = [];

  try {
    for (const file of files) {
      const extension = fileExtensions[file.type];
      if (!extension || file.size > MAX_FILE_SIZE) {
        throw new Error('只支持不超过 20 MB 的 JPG、PNG 或 WebP 图片。');
      }

      const fileName = `${Date.now()}-${randomUUID()}${extension}`;
      await fs.writeFile(path.join(uploadDir, fileName), Buffer.from(await file.arrayBuffer()));
      created.push(createManagedPhoto({
        fileName,
        cap: files.length === 1 && requestedCaption ? requestedCaption : captionFromFile(file.name),
        loc: location.key,
        locLabel: `${location.countryLabel} · ${location.label}`,
        year,
      }));
    }
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '上传失败，请重试。' },
      { status: 400 },
    );
  }

  return NextResponse.json({ photos: created }, { status: 201 });
}

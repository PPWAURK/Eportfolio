import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import { isPhotoAdmin } from '@/lib/photoAdmin';
import { removeManagedPhoto, uploadedPhotoPath, uploadedPhotos } from '@/lib/photoStore';

export const dynamic = 'force-dynamic';

function unauthorized() {
  return NextResponse.json({ error: '需要登录照片管理后台。' }, { status: 401 });
}

export function GET(request: NextRequest) {
  if (!isPhotoAdmin(request)) return unauthorized();
  return NextResponse.json({ photos: uploadedPhotos() });
}

export async function DELETE(request: NextRequest) {
  if (!isPhotoAdmin(request)) return unauthorized();

  const { id } = await request.json() as { id?: number };
  if (!Number.isInteger(id) || id === undefined) {
    return NextResponse.json({ error: '无效的照片编号。' }, { status: 400 });
  }

  const fileName = removeManagedPhoto(id);
  if (!fileName) return NextResponse.json({ error: '照片不存在。' }, { status: 404 });

  const filePath = uploadedPhotoPath(fileName);
  if (filePath) await fs.unlink(filePath).catch(() => undefined);
  return NextResponse.json({ ok: true });
}

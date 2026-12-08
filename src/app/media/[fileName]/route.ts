import fs from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { uploadedPhotoPath } from '@/lib/photoStore';

export const dynamic = 'force-dynamic';

const contentTypes: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

export async function GET(_request: NextRequest, context: RouteContext<'/media/[fileName]'>) {
  const { fileName } = await context.params;
  const filePath = uploadedPhotoPath(fileName);
  const contentType = contentTypes[path.extname(fileName).toLowerCase()];
  if (!filePath || !contentType) return new NextResponse(null, { status: 404 });

  try {
    const file = await fs.readFile(filePath);
    return new NextResponse(file, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}

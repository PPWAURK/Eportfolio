import { NextRequest, NextResponse } from 'next/server';
import {
  createPhotoAdminSession,
  isPhotoAdmin,
  photoAdminConfigured,
  PHOTO_ADMIN_COOKIE,
  photoAdminCookieOptions,
  verifyPhotoAdminPassword,
} from '@/lib/photoAdmin';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  return NextResponse.json({
    configured: photoAdminConfigured(),
    authenticated: isPhotoAdmin(request),
  });
}

export async function POST(request: NextRequest) {
  if (!photoAdminConfigured()) {
    return NextResponse.json(
      { error: 'PHOTO_ADMIN_PASSWORD is not configured on the server.' },
      { status: 503 },
    );
  }

  const { password } = await request.json() as { password?: string };
  if (!password || !verifyPhotoAdminPassword(password)) {
    return NextResponse.json({ error: '密码不正确。' }, { status: 401 });
  }

  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(PHOTO_ADMIN_COOKIE, createPhotoAdminSession(), photoAdminCookieOptions);
  return response;
}

export function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(PHOTO_ADMIN_COOKIE, '', { ...photoAdminCookieOptions, maxAge: 0 });
  return response;
}

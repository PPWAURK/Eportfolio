import { createHmac, timingSafeEqual } from 'crypto';
import type { NextRequest } from 'next/server';

export const PHOTO_ADMIN_COOKIE = 'photo_admin_session';

const SESSION_TTL_SECONDS = 60 * 60 * 12;

function secret() {
  return process.env.PHOTO_ADMIN_PASSWORD ?? '';
}

function signature(value: string) {
  return createHmac('sha256', secret()).update(value).digest('base64url');
}

export function photoAdminConfigured() {
  return Boolean(secret());
}

export function verifyPhotoAdminPassword(password: string) {
  const configuredPassword = secret();
  if (!configuredPassword) return false;

  const expected = Buffer.from(configuredPassword);
  const received = Buffer.from(password);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function createPhotoAdminSession() {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  return `${expiresAt}.${signature(String(expiresAt))}`;
}

export function isPhotoAdmin(request: NextRequest) {
  if (!photoAdminConfigured()) return false;

  const session = request.cookies.get(PHOTO_ADMIN_COOKIE)?.value;
  if (!session) return false;

  const [expiresAt, receivedSignature] = session.split('.');
  if (!expiresAt || !receivedSignature || Number(expiresAt) < Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expectedSignature = signature(expiresAt);
  const expected = Buffer.from(expectedSignature);
  const received = Buffer.from(receivedSignature);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export const photoAdminCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: SESSION_TTL_SECONDS,
};

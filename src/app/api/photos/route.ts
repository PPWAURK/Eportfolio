import { uploadedPhotos } from '@/lib/photoStore';

export const dynamic = 'force-dynamic';

export function GET() {
  return Response.json({ photos: uploadedPhotos() });
}

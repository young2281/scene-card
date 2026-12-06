// lib/image.ts — 덱 표지 · 프로필 사진으로 올릴 이미지를 브라우저에서 미리 줄임 (서버 · 버킷 제한 2MB)

/** 사용자에게 그대로 보여줘도 되는 이미지 오류 */
export class CoverError extends Error {}

export const MAX_COVER_BYTES = 2 * 1024 * 1024;
const MAX_SIDE = 1000;
const QUALITIES = [0.85, 0.7, 0.55, 0.4];

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

/** 이미지를 JPEG 로 줄여서 돌려줘요. 이미지가 아니거나 끝내 2MB 안에 못 맞추면 CoverError */
export async function resizeCover(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new CoverError('이미지 파일만 올릴 수 있어요');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new CoverError('이 이미지는 열 수 없어요 (JPEG · PNG · WebP를 올려 주세요)');
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new CoverError('이미지를 처리할 수 없어요');
  // JPEG 는 투명이 없어서, 투명한 PNG 가 까맣게 나오지 않도록 흰 바탕을 깔아요
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  for (const q of QUALITIES) {
    const blob = await toBlob(canvas, q);
    if (blob && blob.size <= MAX_COVER_BYTES) return blob;
  }
  throw new CoverError('이미지가 너무 커요 · 더 작은 이미지를 골라 주세요');
}

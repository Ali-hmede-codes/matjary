// A big phone photo has far more pixels than the storefront ever displays.
// Resizing it in the browser before upload cuts the network wait and the
// worker's decode cost. Small photos pass through untouched, and any browser
// that cannot decode one simply keeps the original file for the normal upload.

export const OPTIMIZE_IMAGE_MAX_SIDE = 2400;
export const OPTIMIZE_IMAGE_MIN_BYTES = 300 * 1024;
export const OPTIMIZE_IMAGE_SKIP_SMALL_BYTES = 1_500_000;
const IMAGE_QUALITY = 0.9;
const IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export interface ImageDimensions {
  width: number;
  height: number;
}

/** Scale an image down to fit within `maxSide`, never upscaling it. */
export function fitImageDimensions(
  width: number,
  height: number,
  maxSide: number = OPTIMIZE_IMAGE_MAX_SIDE,
): ImageDimensions {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  )
    return { width: 0, height: 0 };
  const largest = Math.max(width, height);
  if (!Number.isFinite(maxSide) || maxSide <= 0 || largest <= maxSide)
    return { width: Math.round(width), height: Math.round(height) };
  const scale = maxSide / largest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Cheap checks before decoding; the browser's codec availability comes later. */
export function shouldOptimizeImage(type: string, size: number): boolean {
  return IMAGE_TYPES.has(type) && size >= OPTIMIZE_IMAGE_MIN_BYTES;
}

/** Turn a canvas blob into a file, keeping the base name with a matching suffix. */
function optimizedFile(blob: Blob, original: File): File | null {
  if (!IMAGE_TYPES.has(blob.type)) return null;
  const extension =
    blob.type === 'image/jpeg'
      ? 'jpg'
      : blob.type === 'image/webp'
        ? 'webp'
        : blob.type === 'image/png'
          ? 'png'
          : 'avif';
  const base = original.name.replace(/\.[^./\\]+$/u, '') || 'photo';
  return new File([blob], `${base}.${extension}`, {
    type: blob.type,
    lastModified: original.lastModified,
  });
}

/**
 * Re-encode one image when it is large enough to matter. Returns the original
 * file on any unsupported browser, decode error, or when the result is not
 * smaller, so the normal upload path never gets worse.
 */
export async function optimizeImageFile(
  file: File,
  options: { maxSide?: number; quality?: number } = {},
): Promise<File> {
  if (!shouldOptimizeImage(file.type, file.size)) return file;
  if (
    typeof createImageBitmap !== 'function' ||
    typeof document === 'undefined'
  )
    return file;
  const maxSide = options.maxSide ?? OPTIMIZE_IMAGE_MAX_SIDE;
  const quality = options.quality ?? IMAGE_QUALITY;
  let bitmap: ImageBitmap | undefined;
  try {
    try {
      bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
      });
    } catch {
      // Older browsers reject the orientation option; retry with the default.
      bitmap = await createImageBitmap(file);
    }
    const target = fitImageDimensions(bitmap.width, bitmap.height, maxSide);
    if (target.width < 1 || target.height < 1) return file;
    const resized =
      target.width !== bitmap.width || target.height !== bitmap.height;
    if (!resized && file.size < OPTIMIZE_IMAGE_SKIP_SMALL_BYTES) return file;
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, target.width, target.height);
    // JPEG inputs stay JPEG; everything else prefers WebP, which preserves
    // transparency for PNG logos. A browser without a WebP encoder returns a
    // PNG blob instead, and that is accepted only if it is actually smaller.
    const preferred = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, preferred, quality),
    );
    if (!blob || blob.size >= file.size) return file;
    return optimizedFile(blob, file) ?? file;
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}

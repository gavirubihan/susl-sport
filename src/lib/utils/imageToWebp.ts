import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_RAW_UPLOAD_BYTES,
  MAX_UPLOAD_BYTES,
  UPLOAD_OUTPUT_FORMAT,
  type UploadPurpose,
} from "@/lib/contracts/uploads";

export interface WebpProfile {
  maxDimension: number;
  quality: number;
}

export const WEBP_UPLOAD_PROFILES: Record<UploadPurpose, WebpProfile> = {
  "sport-logo": { maxDimension: 512, quality: 0.9 },
  "profile-photo": { maxDimension: 512, quality: 0.86 },
  "sport-cover": { maxDimension: 1920, quality: 0.85 },
  "sport-gallery": { maxDimension: 1920, quality: 0.85 },
  "event-post": { maxDimension: 1600, quality: 0.85 },
};

/**
 * Replaces a trailing raster image extension with `.webp`, or appends `.webp`.
 */
export function toWebpFileName(originalName: string): string {
  const trimmed = originalName.trim();
  if (!trimmed) return `image.${UPLOAD_OUTPUT_FORMAT}`;
  const replaced = trimmed.replace(/\.(?:jpe?g|png|webp)$/i, `.${UPLOAD_OUTPUT_FORMAT}`);
  if (replaced.toLowerCase().endsWith(`.${UPLOAD_OUTPUT_FORMAT}`)) {
    return replaced;
  }
  return `${replaced}.${UPLOAD_OUTPUT_FORMAT}`;
}

interface DecodedSource {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

async function decodeImage(file: File): Promise<DecodedSource> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => {
        if (typeof bitmap.close === "function") {
          bitmap.close();
        }
      },
    };
  }

  return new Promise<DecodedSource>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the selected image file."));
    };
    img.src = url;
  });
}

function encodeCanvasToWebp(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/webp", quality);
  });
}

/**
 * Converts JPG, PNG, or oversized WebP files into optimized WebP files before upload.
 * Preserves alpha transparency for logos and PNGs, and never upscales smaller images.
 */
export async function convertImageToWebp(file: File, purpose: UploadPurpose): Promise<File> {
  if (!(ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type)) {
    throw new Error("Only JPG, PNG, and WebP images are allowed.");
  }
  if (file.size > MAX_RAW_UPLOAD_BYTES) {
    throw new Error("Source image must be 15 MB or smaller.");
  }

  const profile = WEBP_UPLOAD_PROFILES[purpose];
  const decoded = await decodeImage(file);

  try {
    const maxSide = Math.max(decoded.width, decoded.height);
    if (maxSide === 0) {
      throw new Error("Invalid image dimensions.");
    }

    // Fast path: already WebP, within target dimensions, and under upload size limit
    if (
      file.type === "image/webp" &&
      maxSide <= profile.maxDimension &&
      file.size <= MAX_UPLOAD_BYTES
    ) {
      return new File([file], toWebpFileName(file.name), {
        type: "image/webp",
        lastModified: file.lastModified,
      });
    }

    const scale = maxSide > profile.maxDimension ? profile.maxDimension / maxSide : 1;
    const targetWidth = Math.max(1, Math.round(decoded.width * scale));
    const targetHeight = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas image optimization is unavailable in this browser.");
    }

    ctx.clearRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(decoded.source, 0, 0, targetWidth, targetHeight);

    let blob = await encodeCanvasToWebp(canvas, profile.quality);
    if (!blob || blob.type !== "image/webp") {
      throw new Error(
        "Your browser could not convert this image to WebP. Please try a different image or modern browser."
      );
    }

    if (blob.size > MAX_UPLOAD_BYTES) {
      blob = await encodeCanvasToWebp(canvas, 0.72);
    }

    if (!blob || blob.type !== "image/webp") {
      throw new Error(
        "Your browser could not convert this image to WebP. Please try a different image or modern browser."
      );
    }

    if (blob.size > MAX_UPLOAD_BYTES) {
      throw new Error(
        "Image is still larger than 5 MB after WebP optimization. Please choose a smaller image."
      );
    }

    return new File([blob], toWebpFileName(file.name), {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } finally {
    decoded.cleanup();
  }
}

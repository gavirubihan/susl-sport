const OPTIMIZED_HOSTS = new Set([
  "res.cloudinary.com",
  "images.unsplash.com",
  "lh3.googleusercontent.com",
]);

export type CloudinaryTransformOptions = {
  width?: number;
  height?: number;
  crop?: "fill" | "fit" | "limit" | "scale" | "thumb";
};

/**
 * Adds responsive Cloudinary delivery parameters (`f_auto,q_auto,...`) to
 * `res.cloudinary.com/.../image/upload/...` URLs that do not already contain
 * an explicit transformation segment. Returns other URLs unchanged.
 */
export function optimizeCloudinaryUrl(
  url: string | null | undefined,
  options: CloudinaryTransformOptions = {}
): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  const marker = "/image/upload/";
  const idx = trimmed.indexOf(marker);
  if (idx === -1 || !trimmed.includes("res.cloudinary.com")) {
    return trimmed;
  }

  const afterMarker = trimmed.slice(idx + marker.length);
  // If already transformed (not starting with a version token `v12345/` or folder name containing no commas), leave alone
  const firstSegment = afterMarker.split("/")[0] ?? "";
  const hasTransforms =
    firstSegment.includes("f_") ||
    firstSegment.includes("q_") ||
    firstSegment.includes("w_") ||
    firstSegment.includes("c_");
  if (hasTransforms) {
    return trimmed;
  }

  const parts = ["f_auto", "q_auto"];
  if (options.width) {
    parts.push(`c_${options.crop ?? "fill"}`);
    parts.push(`w_${Math.round(options.width)}`);
  }
  if (options.height) {
    parts.push(`h_${Math.round(options.height)}`);
  }

  const prefix = trimmed.slice(0, idx + marker.length);
  return `${prefix}${parts.join(",")}/${afterMarker}`;
}

/**
 * Returns `true` when `next/image` can safely optimize this image URL.
 * Local relative paths and known remote hosts return `true`; blob/data/unknown hosts return `false`.
 */
export function isNextImageOptimizedHost(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) return true;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return false;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && OPTIMIZED_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

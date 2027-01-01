"use client";

import { useEffect, useState } from "react";
import Image, { type ImageProps } from "next/image";
import {
  isNextImageOptimizedHost,
  optimizeCloudinaryUrl,
  type CloudinaryTransformOptions,
} from "@/lib/utils/cloudinaryUrl";

export type AppImageProps = Omit<ImageProps, "src" | "alt"> & {
  src: string;
  alt: string;
  fallbackSrc?: string;
  cloudinary?: CloudinaryTransformOptions;
};

/**
 * Shared image wrapper built on `next/image` with automatic Cloudinary delivery
 * transforms (`f_auto,q_auto,w_*`), safe `unoptimized` fallback for blob/data/unknown
 * hosts, and graceful `fallbackSrc` switching on error.
 */
export default function AppImage({
  src,
  alt,
  fallbackSrc,
  cloudinary,
  onError,
  unoptimized,
  ...props
}: AppImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const activeRawSrc = failed && fallbackSrc ? fallbackSrc : src;
  const resolvedSrc = cloudinary
    ? optimizeCloudinaryUrl(activeRawSrc, cloudinary)
    : activeRawSrc;
  const shouldBypassOptimizer =
    unoptimized ?? !isNextImageOptimizedHost(resolvedSrc);

  return (
    <Image
      {...props}
      alt={alt}
      onError={(event) => {
        if (!failed && fallbackSrc && fallbackSrc !== src) {
          setFailed(true);
        }
        onError?.(event);
      }}
      src={resolvedSrc}
      unoptimized={shouldBypassOptimizer}
    />
  );
}

export { AppImage };

"use client";

import { useEffect, useState } from "react";
import SportIcon from "./SportsIconLibrary";

export type SportLogoVariant = "hero" | "badge" | "tile" | "preview" | "crest";
export type SportLogoSize = "sm" | "md" | "lg";

export interface SportLogoProps {
  slug: string;
  name: string;
  logoUrl?: string | null;
  variant?: SportLogoVariant;
  size?: SportLogoSize;
  className?: string;
}

const TILE_BOX: Record<SportLogoSize, string> = {
  sm: "h-10 w-10 rounded-lg",
  md: "h-12 w-12 rounded-xl",
  lg: "h-24 w-24 rounded-2xl",
};

const TILE_ICON_SIZE: Record<SportLogoSize, number> = {
  sm: 20,
  md: 24,
  lg: 44,
};

const BADGE_BOX: Record<SportLogoSize, string> = {
  sm: "h-9 w-9 rounded-lg",
  md: "h-11 w-11 rounded-xl",
  lg: "h-14 w-14 rounded-xl",
};

const BADGE_ICON_SIZE: Record<SportLogoSize, number> = {
  sm: 18,
  md: 22,
  lg: 28,
};

/**
 * Renders a sport's uploaded logo with `object-contain`, falling back automatically
 * to the matching vector emblem from `SportsIconLibrary` when no logo exists or if
 * the image fails to load.
 */
export default function SportLogo({
  slug,
  name,
  logoUrl,
  variant = "tile",
  size = "md",
  className = "",
}: SportLogoProps) {
  const trimmedUrl = logoUrl?.trim() ?? "";
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [trimmedUrl]);

  const showImage = Boolean(trimmedUrl) && !imgError;

  if (variant === "hero") {
    return (
      <div
        className={`grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl sm:h-20 sm:w-20 ${
          showImage
            ? "bg-white/95 p-2 shadow-lg ring-1 ring-white/30"
            : "border border-white/15 bg-slate-900/60 text-white shadow-md backdrop-blur-md"
        } ${className}`}
      >
        {showImage ? (
          <img
            alt={`${name} logo`}
            className="h-full w-full object-contain"
            loading="eager"
            onError={() => setImgError(true)}
            src={trimmedUrl}
          />
        ) : (
          <SportIcon size={38} sport={slug || name} strokeWidth={1.7} />
        )}
      </div>
    );
  }

  if (variant === "crest") {
    return (
      <div
        className={`grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-md ring-4 ring-white dark:border-slate-700 dark:bg-slate-900 dark:ring-slate-900 ${
          showImage ? "p-2" : "text-primary-700 dark:text-primary-300"
        } ${className}`}
      >
        {showImage ? (
          <img
            alt={`${name} logo`}
            className="h-full w-full object-contain"
            loading="lazy"
            onError={() => setImgError(true)}
            src={trimmedUrl}
          />
        ) : (
          <SportIcon size={28} sport={slug || name} strokeWidth={1.75} />
        )}
      </div>
    );
  }

  if (variant === "badge") {
    return (
      <div
        className={`grid shrink-0 place-items-center overflow-hidden border border-white/80 bg-white/95 shadow-sm backdrop-blur-xs dark:border-slate-700/80 dark:bg-slate-900/90 ${
          showImage ? "p-1.5" : "text-primary-700 dark:text-primary-300"
        } ${BADGE_BOX[size]} ${className}`}
      >
        {showImage ? (
          <img
            alt={`${name} logo`}
            className="h-full w-full object-contain"
            loading="lazy"
            onError={() => setImgError(true)}
            src={trimmedUrl}
          />
        ) : (
          <SportIcon size={BADGE_ICON_SIZE[size]} sport={slug || name} strokeWidth={1.7} />
        )}
      </div>
    );
  }

  if (variant === "preview") {
    return (
      <div
        className={`grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 ${
          showImage ? "bg-white p-2 dark:bg-slate-900" : "text-primary-700 dark:text-primary-300"
        } ${className}`}
      >
        {showImage ? (
          <img
            alt={`${name} logo preview`}
            className="h-full w-full object-contain"
            onError={() => setImgError(true)}
            src={trimmedUrl}
          />
        ) : (
          <SportIcon size={44} sport={slug || name} strokeWidth={1.65} />
        )}
      </div>
    );
  }

  // Default: "tile"
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden ${
        showImage
          ? "border border-slate-200/80 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-800/80"
          : "border border-primary-100/70 bg-primary-50/80 text-primary-700 dark:border-primary-900/50 dark:bg-primary-950/50 dark:text-primary-300"
      } ${TILE_BOX[size]} ${className}`}
    >
      {showImage ? (
        <img
          alt={`${name} logo`}
          className="h-full w-full object-contain"
          loading="lazy"
          onError={() => setImgError(true)}
          src={trimmedUrl}
        />
      ) : (
        <SportIcon size={TILE_ICON_SIZE[size]} sport={slug || name} strokeWidth={1.7} />
      )}
    </span>
  );
}

export { SportLogo };

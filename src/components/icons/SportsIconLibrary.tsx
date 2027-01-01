import { type ReactNode } from "react";

export const SPORT_ICON_KEYS = [
  "football",
  "rugby",
  "basketball",
  "netball",
  "volleyball",
  "cricket",
  "elle",
  "badminton",
  "tennis",
  "table-tennis",
  "squash",
  "swimming",
  "athletics",
  "hockey",
  "chess",
  "carrom",
  "karate",
  "boxing",
  "wrestling",
  "weightlifting",
  "cycling",
  "rowing",
  "archery",
  "baseball",
  "handball",
  "default",
] as const;

export type SportIconKey = (typeof SPORT_ICON_KEYS)[number];

export interface SportIconCatalogEntry {
  key: SportIconKey;
  label: string;
  aliases: readonly string[];
}

export const SPORT_ICON_CATALOG: readonly SportIconCatalogEntry[] = [
  { key: "football", label: "Football", aliases: ["football", "soccer", "futsal"] },
  { key: "rugby", label: "Rugby", aliases: ["rugby", "rugby-football", "american-football"] },
  { key: "basketball", label: "Basketball", aliases: ["basketball", "3x3-basketball"] },
  { key: "netball", label: "Netball", aliases: ["netball"] },
  {
    key: "volleyball",
    label: "Volleyball",
    aliases: ["volleyball", "beach-volleyball", "indoor-volleyball"],
  },
  { key: "cricket", label: "Cricket", aliases: ["cricket"] },
  { key: "elle", label: "Elle", aliases: ["elle"] },
  { key: "badminton", label: "Badminton", aliases: ["badminton", "shuttlecock"] },
  { key: "tennis", label: "Tennis", aliases: ["tennis", "lawn-tennis"] },
  {
    key: "table-tennis",
    label: "Table Tennis",
    aliases: ["table-tennis", "ping-pong", "pingpong", "tt"],
  },
  { key: "squash", label: "Squash", aliases: ["squash"] },
  {
    key: "swimming",
    label: "Swimming",
    aliases: ["swimming", "aquatics", "water-polo", "diving"],
  },
  {
    key: "athletics",
    label: "Athletics",
    aliases: ["athletics", "track", "track-and-field", "road-race", "cross-country", "running"],
  },
  { key: "hockey", label: "Hockey", aliases: ["hockey", "field-hockey"] },
  { key: "chess", label: "Chess", aliases: ["chess"] },
  { key: "carrom", label: "Carrom", aliases: ["carrom"] },
  {
    key: "karate",
    label: "Karate / Martial Arts",
    aliases: ["karate", "taekwondo", "judo", "wushu", "martial-arts", "kickboxing"],
  },
  { key: "boxing", label: "Boxing", aliases: ["boxing"] },
  { key: "wrestling", label: "Wrestling", aliases: ["wrestling", "kabaddi"] },
  {
    key: "weightlifting",
    label: "Weightlifting",
    aliases: ["weightlifting", "powerlifting", "gym", "bodybuilding"],
  },
  { key: "cycling", label: "Cycling", aliases: ["cycling", "bicycle", "mountain-biking"] },
  { key: "rowing", label: "Rowing", aliases: ["rowing", "canoeing", "kayaking", "sailing"] },
  { key: "archery", label: "Archery", aliases: ["archery", "shooting", "air-rifle"] },
  { key: "baseball", label: "Baseball / Softball", aliases: ["baseball", "softball"] },
  { key: "handball", label: "Handball", aliases: ["handball"] },
  { key: "default", label: "General Sport", aliases: ["trophy", "sports", "general"] },
];

const EXACT_ALIAS_MAP = new Map<string, SportIconKey>();
for (const entry of SPORT_ICON_CATALOG) {
  EXACT_ALIAS_MAP.set(entry.key, entry.key);
  for (const alias of entry.aliases) {
    EXACT_ALIAS_MAP.set(alias, entry.key);
  }
}

// Ordered from most-specific to least-specific so multi-word sports match cleanly
// (e.g. `table-tennis` before `tennis`, `rugby-football` before `football`).
const KEYWORD_MATCHERS: ReadonlyArray<{ pattern: RegExp; key: SportIconKey }> = [
  { pattern: /\b(table-tennis|ping-?pong)\b/, key: "table-tennis" },
  { pattern: /\b(rugby|american-football)\b/, key: "rugby" },
  { pattern: /\bnetball\b/, key: "netball" },
  { pattern: /\bvolleyball\b/, key: "volleyball" },
  { pattern: /\bbasketball\b/, key: "basketball" },
  { pattern: /\b(baseball|softball)\b/, key: "baseball" },
  { pattern: /\bhandball\b/, key: "handball" },
  { pattern: /\b(football|soccer|futsal)\b/, key: "football" },
  { pattern: /\bcricket\b/, key: "cricket" },
  { pattern: /\belle\b/, key: "elle" },
  { pattern: /\b(badminton|shuttlecock)\b/, key: "badminton" },
  { pattern: /\bsquash\b/, key: "squash" },
  { pattern: /\b(lawn-tennis|tennis)\b/, key: "tennis" },
  { pattern: /\b(swim|swimming|aquatic|water-polo|diving)\b/, key: "swimming" },
  { pattern: /\b(track-and-field|athletics|track|sprint|marathon|cross-country|road-race)\b/, key: "athletics" },
  { pattern: /\bhockey\b/, key: "hockey" },
  { pattern: /\bchess\b/, key: "chess" },
  { pattern: /\bcarrom\b/, key: "carrom" },
  { pattern: /\b(karate|taekwondo|judo|wushu|martial-arts|kickboxing)\b/, key: "karate" },
  { pattern: /\bboxing\b/, key: "boxing" },
  { pattern: /\b(wrestling|kabaddi)\b/, key: "wrestling" },
  { pattern: /\b(weightlifting|powerlifting|bodybuilding|barbell)\b/, key: "weightlifting" },
  { pattern: /\b(cycling|bicycle|bike)\b/, key: "cycling" },
  { pattern: /\b(rowing|canoe|kayak|sailing)\b/, key: "rowing" },
  { pattern: /\b(archery|shooting|rifle)\b/, key: "archery" },
];

/**
 * Resolves a sport slug or display name to an accurate icon key in the shared
 * Sports Icon Library. Falls back to `"default"` when no specific match exists.
 */
export function resolveSportIconKey(slugOrName: string): SportIconKey {
  const normalized = slugOrName
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!normalized) return "default";

  const exact = EXACT_ALIAS_MAP.get(normalized);
  if (exact) return exact;

  for (const matcher of KEYWORD_MATCHERS) {
    if (matcher.pattern.test(normalized)) {
      return matcher.key;
    }
  }

  return "default";
}

// Replace the existing SPORT_ICON_PATHS constant in your icon library with this one.
// Many paths are from Tabler Icons (MIT, https://tabler.io/icons), (c) Pawel Kuna; the rest are custom.
const SPORT_ICON_PATHS: Record<SportIconKey, ReactNode> = {
  football: (
    <>
      <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
      <path d="M12 7l4.76 3.45l-1.76 5.55h-6l-1.76 -5.55l4.76 -3.45" />
      <path d="M12 7v-4m3 13l2.5 3m-.74 -8.55l3.74 -1.45m-11.44 7.05l-2.56 2.95m.74 -8.55l-3.74 -1.45" />
    </>
  ),
  rugby: (
    <>
      <path d="M4.5 19.5c-2.5-2.5-1.8-8.6 2.2-12.8s10.3-4.7 12.8-2.2s1.8 8.6-2.2 12.8s-10.3 4.7-12.8 2.2z" />
      <path d="M4.5 19.5c1-5 10-14 15-15" />
      <path d="M9.5 11.5l3 3M11.5 9.5l3 3" />
    </>
  ),
  basketball: (
    <>
      <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
      <path d="M5.65 5.65l12.7 12.7" />
      <path d="M5.65 18.35l12.7 -12.7" />
      <path d="M12 3a9 9 0 0 0 9 9" />
      <path d="M3 12a9 9 0 0 1 9 9" />
    </>
  ),
  netball: (
    <>
      <path d="M7 21v-15" />
      <path d="M4 21h6" />
      <path d="M7 6h5" />
      <ellipse cx="15.5" cy="6" rx="3.5" ry="1.4" />
      <path d="M12.5 7l1 5h4l1-5M13 9.5h5" />
      <circle cx="17" cy="17.5" r="3.5" />
      <path d="M13.8 16.2c2.5 .3 4.5 2 5 4.5" />
    </>
  ),
  volleyball: (
    <>
      <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
      <path d="M12 12a8 8 0 0 0 8 4" />
      <path d="M7.5 13.5a12 12 0 0 0 8.5 6.5" />
      <path d="M12 12a8 8 0 0 0 -7.464 4.928" />
      <path d="M12.951 7.353a12 12 0 0 0 -9.88 4.111" />
      <path d="M12 12a8 8 0 0 0 -.536 -8.928" />
      <path d="M15.549 15.147a12 12 0 0 0 1.38 -10.611" />
    </>
  ),
  cricket: (
    <>
      <path d="M11.105 18.79l-1 .992a4.159 4.159 0 0 1 -6.038 -5.715l.157 -.166l8.282 -8.401l1.5 1.5l3.45 -3.391a2.08 2.08 0 0 1 3.057 2.815l-.116 .126l-3.391 3.45l1.5 1.5l-3.668 3.617" />
      <path d="M10.5 7.5l6 6" />
      <path d="M11 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" />
    </>
  ),
  elle: (
    <>
      <path d="M3.5 19l11-11c1.8-1.8 3.8-3.5 5-2.5s-.700 3.2-2.5 5l-11 11z" />
      <path d="M3 18.5l2.5 2.5" />
      <circle cx="6" cy="6" r="3" />
      <path d="M4 4c1.8 .8 3.2 2.2 4 4" />
    </>
  ),
  badminton: (
    <>
      <circle cx="6.5" cy="17.5" r="3" />
      <path d="M4.4 15.4l-1.4-10.4l5 3l3-5l3 5l5 -1l-1 5l3 3l-12.4 3.6" />
      <path d="M8.5 15.5l5.5-7.5M9 15.8l8-4.8M8 14.6l.5-6.6" />
    </>
  ),
  tennis: (
    <>
      <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
      <path d="M6 5.3a9 9 0 0 1 0 13.4" />
      <path d="M18 5.3a9 9 0 0 0 0 13.4" />
    </>
  ),
  "table-tennis": (
    <>
      <path d="M12.718 20.713a7.64 7.64 0 0 1 -7.48 -12.755l.72 -.72a7.643 7.643 0 0 1 9.105 -1.283l2.387 -2.345a2.08 2.08 0 0 1 3.057 2.815l-.116 .126l-2.346 2.387a7.644 7.644 0 0 1 -1.052 8.864" />
      <path d="M11 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0" />
      <path d="M9.3 5.3l9.4 9.4" />
    </>
  ),
  squash: (
    <>
      <ellipse cx="14.5" cy="8.5" rx="4.5" ry="6.5" transform="rotate(45 14.5 8.5)" />
      <path d="M10 13l-6.5 6.5l1.5 1.5l6.5-6.5" />
      <path d="M11.5 8.5l3.5 3.5M13.5 6l4 4" />
      <circle cx="18" cy="18" r="1.6" />
    </>
  ),
  swimming: (
    <>
      <path d="M14 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
      <path d="M6 11l4 -2l3.5 3l-1.5 2" />
      <path d="M3 16.75a2.4 2.4 0 0 0 1 .25a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 2 -1a2.4 2.4 0 0 1 2 -1a2.4 2.4 0 0 1 2 1a2.4 2.4 0 0 0 2 1a2.4 2.4 0 0 0 1 -.25" />
    </>
  ),
  athletics: (
    <>
      <path d="M11.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
      <path d="M4 17l5 1l.75 -1.5" />
      <path d="M15 21v-4l-4 -3l1 -6" />
      <path d="M7 12v-3l5 -1l3 3l3 1" />
    </>
  ),
  hockey: (
    <>
      <path d="M16 3l-7.5 14.5c-1 2-2.6 2.8-4.2 2c-1.5-.8-1.8-2.6-.8-4.5" />
      <path d="M13.5 7l2.7 1.4" />
      <circle cx="17" cy="18" r="2.5" />
    </>
  ),
  chess: (
    <>
      <path d="M8 16l-1.447 .724a1 1 0 0 0 -.553 .894v2.382h12v-2.382a1 1 0 0 0 -.553 -.894l-1.447 -.724h-8" />
      <path d="M9 3l1 3l-3.491 2.148a1 1 0 0 0 .524 1.852h2.967l-2.073 6h7.961l.112 -5c0 -3 -1.09 -5.983 -4 -7c-1.94 -.678 -2.94 -1.011 -3 -1" />
    </>
  ),
  carrom: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="6.5" cy="6.5" r="1" />
      <circle cx="17.5" cy="6.5" r="1" />
      <circle cx="6.5" cy="17.5" r="1" />
      <circle cx="17.5" cy="17.5" r="1" />
      <circle cx="12" cy="12" r="3.5" />
      <circle cx="12" cy="12" r="0.75" />
    </>
  ),
  karate: (
    <>
      <path d="M3 9l4.5 1l3 2.5" />
      <path d="M13 21v-8l3 -5.5" />
      <path d="M8 4.5l4 2l4 1l4 3.5l-2 3.5" />
      <path d="M15.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
    </>
  ),
  boxing: (
    <>
      <path d="M7 15c-2-1.5-3-3.5-3-6c0-3.5 2.5-6 6.5-6h3c4 0 6.5 2.5 6.5 6c0 2.5-1 4.5-2.5 6z" />
      <path d="M7 15h10.5v5a1 1 0 0 1-1 1h-8.5a1 1 0 0 1-1-1z" />
      <path d="M8 9c0 2 1.5 3 3.5 3h2c1.5 0 2.5-1 2.5-2.5" />
      <path d="M10 18h4" />
    </>
  ),
  wrestling: (
    <>
      <circle cx="7" cy="5" r="2" />
      <circle cx="17" cy="5" r="2" />
      <path d="M3 21l2-5l3-3l-1-4l5 2l5-2l-1 4l3 3l2 5" />
      <path d="M8 13l4 3l4-3" />
      <path d="M9.5 21l2.5-5l2.5 5" />
    </>
  ),
  weightlifting: (
    <>
      <path d="M2 12h1" />
      <path d="M6 8h-2a1 1 0 0 0 -1 1v6a1 1 0 0 0 1 1h2" />
      <path d="M6 7v10a1 1 0 0 0 1 1h1a1 1 0 0 0 1 -1v-10a1 1 0 0 0 -1 -1h-1a1 1 0 0 0 -1 1" />
      <path d="M9 12h6" />
      <path d="M15 7v10a1 1 0 0 0 1 1h1a1 1 0 0 0 1 -1v-10a1 1 0 0 0 -1 -1h-1a1 1 0 0 0 -1 1" />
      <path d="M18 8h2a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-2" />
      <path d="M22 12h-1" />
    </>
  ),
  cycling: (
    <>
      <path d="M2 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
      <path d="M16 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
      <path d="M12 19v-4l-3 -3l5 -4l2 3h3" />
      <path d="M13.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
    </>
  ),
  rowing: (
    <>
      <path d="M6.414 6.414a2 2 0 0 0 0 -2.828l-1.414 -1.414l-2.828 2.828l1.414 1.414a2 2 0 0 0 2.828 0" />
      <path d="M17.586 17.586a2 2 0 0 0 0 2.828l1.414 1.414l2.828 -2.828l-1.414 -1.414a2 2 0 0 0 -2.828 0" />
      <path d="M6.5 6.5l11 11" />
      <path d="M22 2.5c-9.983 2.601 -17.627 7.952 -20 19.5c9.983 -2.601 17.627 -7.952 20 -19.5" />
      <path d="M6.5 12.5l5 5" />
      <path d="M12.5 6.5l5 5" />
    </>
  ),
  archery: (
    <>
      <path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
      <path d="M12 7a5 5 0 1 0 5 5" />
      <path d="M13 3.055a9 9 0 1 0 7.941 7.945" />
      <path d="M15 6v3h3l3 -3h-3v-3l-3 3" />
      <path d="M15 9l-3 3" />
    </>
  ),
  baseball: (
    <>
      <path d="M5.636 18.364a9 9 0 1 0 12.728 -12.728a9 9 0 0 0 -12.728 12.728" />
      <path d="M12.495 3.02a9 9 0 0 1 -9.475 9.475" />
      <path d="M20.98 11.505a9 9 0 0 0 -9.475 9.475" />
      <path d="M9 9l2 2" />
      <path d="M13 13l2 2" />
      <path d="M11 7l2 1" />
      <path d="M7 11l1 2" />
      <path d="M16 11l1 2" />
      <path d="M11 16l2 1" />
    </>
  ),
  handball: (
    <>
      <path d="M13 21l3.5 -2l-4.5 -4l2 -4.5" />
      <path d="M5 7l4 3l5 .5l4 2.5l2.5 3" />
      <path d="M4 20l5 -1l1.5 -2" />
      <path d="M13.007 8a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
      <path d="M6.007 3.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0" />
    </>
  ),
  default: (
    <>
      <path d="M8 21l8 0" />
      <path d="M12 17l0 4" />
      <path d="M7 4l10 0" />
      <path d="M17 4v8a5 5 0 0 1 -10 0v-8" />
      <path d="M3 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
      <path d="M17 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
    </>
  ),
};

export interface SportIconProps {
  /** Sport slug or display name (e.g. `"rugby"`, `"Table Tennis"`). */
  sport?: string;
  /** Explicit icon key; takes precedence over `sport`. */
  iconKey?: SportIconKey;
  size?: number;
  className?: string;
  strokeWidth?: number;
  /** Optional accessible label. If omitted, icon is marked `aria-hidden="true"`. */
  title?: string;
}

/**
 * Shared Common Sports Icon Library component.
 * Renders crisp, geometrically accurate 24×24 stroke SVG emblems in both
 * Server and Client Components.
 */
export default function SportIcon({
  sport,
  iconKey,
  size = 24,
  className = "",
  strokeWidth = 1.65,
  title,
}: SportIconProps) {
  const resolvedKey = iconKey ?? resolveSportIconKey(sport ?? "");

  return (
    <svg
      aria-hidden={title ? undefined : true}
      aria-label={title || undefined}
      className={`shrink-0 stroke-current [stroke-linecap:round] [stroke-linejoin:round] ${className}`}
      fill="none"
      height={size}
      role={title ? "img" : undefined}
      strokeWidth={strokeWidth}
      viewBox="0 0 24 24"
      width={size}
    >
      {SPORT_ICON_PATHS[resolvedKey]}
    </svg>
  );
}

export { SportIcon };

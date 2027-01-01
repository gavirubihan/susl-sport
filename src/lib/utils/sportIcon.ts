import type { IconName } from "@/types/icon";
export {
  SPORT_ICON_KEYS,
  SPORT_ICON_CATALOG,
  resolveSportIconKey,
  type SportIconKey,
} from "@/components/icons/SportsIconLibrary";

const SPORT_ICON_MAP: Record<string, IconName> = {
  football: "football",
  soccer: "football",
  basketball: "basketball",
  cricket: "cricket",
  badminton: "badminton",
  swimming: "swimming",
  athletics: "athletics",
  track: "athletics",
};

const FALLBACK_SPORT_COVERS: Record<string, string> = {
  football:
    "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1200&q=80",
  basketball:
    "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1200&q=80",
  badminton:
    "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80",
  athletics:
    "https://images.unsplash.com/photo-1502904550040-7534597429ae?auto=format&fit=crop&w=1600&q=84",
  cricket:
    "https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1200&q=80",
  swimming:
    "https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=1200&q=80",
  volleyball:
    "https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=1200&q=80",
  "table-tennis":
    "https://images.unsplash.com/photo-1534158914592-062992fbe900?auto=format&fit=crop&w=1200&q=80",
  rugby:
    "https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80",
  tennis:
    "https://images.unsplash.com/photo-1595435934249-5df7ed86e1c0?auto=format&fit=crop&w=1200&q=80",
  netball:
    "https://images.unsplash.com/photo-1519861531473-9200262188bf?auto=format&fit=crop&w=1200&q=80",
  hockey:
    "https://images.unsplash.com/photo-1580748141549-71748dbe0bdc?auto=format&fit=crop&w=1200&q=80",
  chess:
    "https://images.unsplash.com/photo-1529699211952-734e80c4d42b?auto=format&fit=crop&w=1200&q=80",
};

const DEFAULT_SPORT_COVER =
  "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80";

export function getSportIcon(slugOrName: string): IconName {
  const key = slugOrName.trim().toLowerCase().replaceAll(" ", "-");
  return SPORT_ICON_MAP[key] ?? "trophy";
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function formatIsoDate(
  iso: string | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }
): string {
  if (!iso) return "TBA";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "TBA";
  return parsed.toLocaleDateString("en-GB", options);
}

export function getFallbackSportCover(slug: string): string {
  const key = slug.trim().toLowerCase().replaceAll(" ", "-");
  return FALLBACK_SPORT_COVERS[key] ?? DEFAULT_SPORT_COVER;
}

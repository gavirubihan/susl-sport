import type { Metadata } from "next";
import SportDetailClient from "./SportDetailClient";
import { getActiveSport } from "@/lib/server/sports";
import { toPublicSportDetail } from "@/lib/contracts/sports";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const normalizedSlug = (slug || "").toLowerCase();

  try {
    const record = await getActiveSport(normalizedSlug);
    const sport = toPublicSportDetail(record.id, record.data);
    return {
      title: sport.name,
      description:
        sport.description ||
        `Explore ${sport.name} team roster, practice timetable, and events at Sabaragamuwa University.`,
      openGraph: {
        title: `${sport.name} · SUSL Sports`,
        description:
          sport.description ||
          `Official ${sport.name} page for Sabaragamuwa University of Sri Lanka.`,
        images: sport.coverImageUrl ? [{ url: sport.coverImageUrl }] : undefined,
      },
    };
  } catch {
    const fallbackName = normalizedSlug
      .split("-")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
    return {
      title: fallbackName || "Sport Details",
      description:
        "View team roster, training schedule, and upcoming events at Sabaragamuwa University of Sri Lanka.",
    };
  }
}

export default function SportDetailPage({ params }: PageProps) {
  return <SportDetailClient params={params} />;
}

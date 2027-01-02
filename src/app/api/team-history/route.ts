import { route } from "@/lib/api/handler";
import { listTeamHistoryQuerySchema } from "@/lib/contracts/roster";
import { listPublicTeamHistory } from "@/lib/server/teamHistory";

export const GET = route(
  async (req) => {
    const sp = req.nextUrl.searchParams;
    const query = listTeamHistoryQuerySchema.parse({
      sportId: sp.get("sportId") ?? "",
      year: sp.get("year") || undefined,
      rosterId: sp.get("rosterId") || undefined,
    });
    return listPublicTeamHistory(query.sportId, query.year, query.rosterId);
  },
  { cache: "public, s-maxage=3600, stale-while-revalidate=7200" }
);

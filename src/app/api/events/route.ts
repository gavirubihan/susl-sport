import { route } from "@/lib/api/handler";
import { listEventsQuerySchema } from "@/lib/contracts/events";
import { listPublicEvents } from "@/lib/server/events";

export const GET = route(
  async (req) => {
    const sp = req.nextUrl.searchParams;
    const query = listEventsQuerySchema.parse({
      scope: sp.get("scope") || undefined,
      sportId: sp.get("sportId") || undefined,
      limit: sp.get("limit") || undefined,
    });
    return listPublicEvents(query);
  },
  { cache: "public, s-maxage=120, stale-while-revalidate=300" }
);

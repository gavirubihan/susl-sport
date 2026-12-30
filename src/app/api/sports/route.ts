import { route } from "@/lib/api/handler";
import { listSportsQuerySchema } from "@/lib/contracts/sports";
import { listPublicSports } from "@/lib/server/sports";

export const GET = route(
  async (req) => {
    const sp = req.nextUrl.searchParams;
    const query = listSportsQuerySchema.parse({
      q: sp.get("q") || undefined,
      participationType: sp.get("participationType") || undefined,
      venueType: sp.get("venueType") || undefined,
      sort: sp.get("sort") || undefined,
    });
    return listPublicSports(query);
  },
  { cache: "public, s-maxage=300, stale-while-revalidate=600" }
);

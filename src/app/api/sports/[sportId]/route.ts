import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { route, parseBody } from "@/lib/api/handler";
import { ApiError, Errors } from "@/lib/api/errors";
import { getClientIp } from "@/lib/api/rateLimit";
import { requireSuperAdmin } from "@/lib/server/auth";
import { deleteSportRequestSchema, sportSlugSchema } from "@/lib/contracts/sports";
import { deleteSportCascade, getPublicSportBundle } from "@/lib/server/sports";

export const GET = route<{ sportId: string }>(
  async (_req, params) => {
    const sportId = sportSlugSchema.parse(params.sportId);
    return getPublicSportBundle(sportId);
  },
  { cache: "public, s-maxage=300, stale-while-revalidate=600" }
);

/**
 * Super Admin resumable delete cascade.
 * Returns HTTP 200 `{ ok: true, data: { deleted: true, counts } }` when complete,
 * or HTTP 202 `{ ok: true, data: { deleted: false, remaining, counts } }` when the
 * 8 s budget is reached so the client can call again idempotently (§6.4).
 */
export async function DELETE(
  req: NextRequest,
  ctx: { params: Promise<{ sportId: string }> }
) {
  try {
    const actor = await requireSuperAdmin(req);
    const { sportId: rawSportId } = await ctx.params;
    const sportId = sportSlugSchema.parse(rawSportId);
    const body = await parseBody(req, deleteSportRequestSchema);

    const result = await deleteSportCascade(sportId, body.confirmName, actor, {
      ipAddress: getClientIp(req),
    });
    return NextResponse.json(
      { ok: true, data: result },
      { status: result.deleted ? 200 : 202 }
    );
  } catch (e) {
    const err =
      e instanceof ZodError
        ? Errors.validation(
            Object.fromEntries(e.issues.map((i) => [i.path.join(".") || "body", i.message]))
          )
        : e instanceof ApiError
          ? e
          : null;

    if (!err) {
      console.error(e);
      return NextResponse.json(
        { ok: false, error: { code: "INTERNAL", message: "Something went wrong" } },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: {
          code: err.code,
          message: err.message,
          ...(err.fields ? { fields: err.fields } : {}),
          ...(err.extra ?? {}),
        },
      },
      { status: err.status }
    );
  }
}

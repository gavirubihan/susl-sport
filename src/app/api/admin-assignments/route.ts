import { parseBody, route } from "@/lib/api/handler";
import { getClientIp, rateLimit } from "@/lib/api/rateLimit";
import { requireAdminOf, requireSuperAdmin, requireUser } from "@/lib/server/auth";
import {
  assignAdminRequestSchema,
  revokeAdminRequestSchema,
} from "@/lib/contracts/assignments";
import { assignSportAdmin, revokeSportAdmin } from "@/lib/server/assignments";

export const POST = route(async (req) => {
  // Check authentication before parsing the request body so unauthenticated callers cannot probe schemas.
  await requireUser(req, { checkRevoked: true });
  const body = await parseBody(req, assignAdminRequestSchema);
  const actor = await requireAdminOf(req, body.sportId);
  await rateLimit(`admin-assign:${actor.uid}`, {
    limit: 10,
    windowSec: 60 * 60,
    code: "ASSIGNMENT_RATE_LIMITED",
  });
  return assignSportAdmin(actor, body.indexNo, body.sportId, getClientIp(req));
});

export const DELETE = route(async (req) => {
  const actor = await requireSuperAdmin(req);
  const body = await parseBody(req, revokeAdminRequestSchema);
  return revokeSportAdmin(actor, body.indexNo, body.sportId, getClientIp(req));
});

import { parseBody, route } from "@/lib/api/handler";
import { getClientIp } from "@/lib/api/rateLimit";
import { requireSuperAdmin } from "@/lib/server/auth";
import {
  assignAdminRequestSchema,
  revokeAdminRequestSchema,
} from "@/lib/contracts/assignments";
import { assignSportAdmin, revokeSportAdmin } from "@/lib/server/assignments";

export const POST = route(async (req) => {
  const actor = await requireSuperAdmin(req);
  const body = await parseBody(req, assignAdminRequestSchema);
  return assignSportAdmin(actor, body.indexNo, body.sportId, getClientIp(req));
});

export const DELETE = route(async (req) => {
  const actor = await requireSuperAdmin(req);
  const body = await parseBody(req, revokeAdminRequestSchema);
  return revokeSportAdmin(actor, body.indexNo, body.sportId, getClientIp(req));
});

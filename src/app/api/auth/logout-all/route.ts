import { route } from "@/lib/api/handler";
import { adminAuth } from "@/lib/server/firebaseAdmin";
import { requireUser } from "@/lib/server/auth";

export const POST = route(async (req) => {
  const caller = await requireUser(req, { checkRevoked: true });
  await adminAuth.revokeRefreshTokens(caller.uid);
  return { revoked: true };
});

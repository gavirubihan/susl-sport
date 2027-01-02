import { parseBody, route } from "@/lib/api/handler";
import { rateLimit } from "@/lib/api/rateLimit";
import { syncRegistrationGenderSchema } from "@/lib/contracts/registrations";
import { requireAdminOf, requireUser } from "@/lib/server/auth";
import { syncRegistrationGender } from "@/lib/server/registrations";

export const POST = route(async (req) => {
  const caller = await requireUser(req, { checkRevoked: true });
  await rateLimit(`reg-gender:${caller.uid}`, { limit: 60, windowSec: 60 });
  const body = await parseBody(req, syncRegistrationGenderSchema);
  await requireAdminOf(req, body.sportId);
  return syncRegistrationGender(body.sportId, body.indexNo);
});

import { parseBody, route } from "@/lib/api/handler";
import { syncRegistrationGenderSchema } from "@/lib/contracts/registrations";
import { requireAdminOf } from "@/lib/server/auth";
import { syncRegistrationGender } from "@/lib/server/registrations";

export const POST = route(async (req) => {
  const body = await parseBody(req, syncRegistrationGenderSchema);
  await requireAdminOf(req, body.sportId);
  return syncRegistrationGender(body.sportId, body.indexNo);
});

import { parseBody, route } from "@/lib/api/handler";
import { requireUser } from "@/lib/server/auth";
import {
  cancelRegistrationRequestSchema,
  registerSportRequestSchema,
} from "@/lib/contracts/registrations";
import {
  cancelRegistration,
  listMine,
  registerStudent,
} from "@/lib/server/registrations";

export const GET = route(async (req) => {
  const caller = await requireUser(req, { role: "student", checkRevoked: true });
  return listMine(caller);
});

export const POST = route(
  async (req) => {
    const caller = await requireUser(req, { role: "student", checkRevoked: true });
    const body = await parseBody(req, registerSportRequestSchema);
    return registerStudent(caller, body.sportId);
  },
  { status: 201 }
);

export const PATCH = route(async (req) => {
  const caller = await requireUser(req, { role: "student", checkRevoked: true });
  const body = await parseBody(req, cancelRegistrationRequestSchema);
  return cancelRegistration(caller, body.sportId);
});

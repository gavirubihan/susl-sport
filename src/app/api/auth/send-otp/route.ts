import { route, parseBody } from "@/lib/api/handler";
import { adminDb } from "@/lib/server/firebaseAdmin";
import { enforceOtpRateLimits, issueOtp, OTP_COOLDOWN_SEC } from "@/lib/server/otp";
import { sendOtpEmail } from "@/lib/server/email";
import { sendOtpRequestSchema } from "@/lib/contracts/auth";

export const POST = route(async (req) => {
  const body = await parseBody(req, sendOtpRequestSchema);

  // Enforce cooldown and hourly limits before checking the student document so
  // existence cannot be inferred from differing responses.
  await enforceOtpRateLimits(body.indexNo);

  const studentSnap = await adminDb.doc(`students/${body.indexNo}`).get();
  if (studentSnap.exists) {
    const status = studentSnap.get("status");
    const email = studentSnap.get("universityEmail") as string | undefined;
    const eligible =
      (body.purpose === "email_verification" && status === "pending_verification") ||
      (body.purpose === "password_reset" && status === "active");

    if (eligible && email) {
      const code = await issueOtp(body.indexNo, body.purpose, { skipRateLimit: true });
      await sendOtpEmail(email, code, body.purpose);
    }
  }

  return { resendAfterSec: OTP_COOLDOWN_SEC };
});

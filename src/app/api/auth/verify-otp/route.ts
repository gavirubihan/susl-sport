import { FieldValue } from "firebase-admin/firestore";
import { route, parseBody } from "@/lib/api/handler";
import { Errors } from "@/lib/api/errors";
import { adminAuth, adminDb } from "@/lib/server/firebaseAdmin";
import { verifyOtp } from "@/lib/server/otp";
import { setStudentClaims } from "@/lib/server/claims";
import { verifyOtpRequestSchema } from "@/lib/contracts/auth";

export const POST = route(async (req) => {
  const body = await parseBody(req, verifyOtpRequestSchema);

  await verifyOtp(body.indexNo, body.purpose, body.code);

  const studentRef = adminDb.doc(`students/${body.indexNo}`);
  const studentSnap = await studentRef.get();
  if (!studentSnap.exists) {
    throw Errors.notFound("Student");
  }

  const uid = studentSnap.get("uid") as string;
  const status = studentSnap.get("status");

  if (body.purpose === "email_verification") {
    if (status !== "pending_verification") {
      throw Errors.forbidden("Account cannot be verified in its current status");
    }
    await studentRef.update({
      status: "active",
      emailVerified: true,
      updatedAt: FieldValue.serverTimestamp(),
    });
    await setStudentClaims(uid, body.indexNo, []);
  } else {
    if (status !== "active") {
      throw Errors.forbidden("Account is not active");
    }
    await adminAuth.updateUser(uid, { password: body.newPassword! });
    await adminAuth.revokeRefreshTokens(uid);
  }

  return { verified: true };
});

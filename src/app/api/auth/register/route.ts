import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { route, parseBody } from "@/lib/api/handler";
import { Errors } from "@/lib/api/errors";
import { getClientIp, rateLimit } from "@/lib/api/rateLimit";
import { adminAuth, adminDb } from "@/lib/server/firebaseAdmin";
import { issueOtp, OTP_COOLDOWN_SEC, OTP_TTL_SEC } from "@/lib/server/otp";
import { sendOtpEmail } from "@/lib/server/email";
import {
  maskEmail,
  registerRequestSchema,
  toSyntheticEmail,
} from "@/lib/contracts/auth";

function isAuthUserNotFound(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "auth/user-not-found"
  );
}

export const POST = route(
  async (req) => {
    await rateLimit(`reg:${getClientIp(req)}`, { limit: 5, windowSec: 3600 });

    const body = await parseBody(req, registerRequestSchema);
    const { indexNo, universityEmail } = body;
    const studentRef = adminDb.doc(`students/${indexNo}`);

    const [studentSnap, emailMatches] = await Promise.all([
      studentRef.get(),
      adminDb
        .collection("students")
        .where("universityEmail", "==", universityEmail)
        .limit(5)
        .get(),
    ]);

    if (studentSnap.exists && studentSnap.get("status") !== "pending_verification") {
      throw Errors.conflict("INDEX_ALREADY_REGISTERED", "This index number is already registered");
    }

    const emailHeldByOther = emailMatches.docs.some((d) => d.id !== indexNo);
    if (emailHeldByOther) {
      throw Errors.conflict("EMAIL_IN_USE", "This university email is already in use");
    }

    const syntheticEmail = toSyntheticEmail(indexNo);
    const dobTimestamp = Timestamp.fromDate(new Date(`${body.dob}T00:00:00.000Z`));

    if (studentSnap.exists && studentSnap.get("status") === "pending_verification") {
      let uid = studentSnap.get("uid") as string | undefined;
      if (uid) {
        try {
          await adminAuth.updateUser(uid, {
            email: syntheticEmail,
            password: body.password,
            displayName: body.fullName,
          });
        } catch (err) {
          if (!isAuthUserNotFound(err)) throw err;
          const created = await adminAuth.createUser({
            email: syntheticEmail,
            password: body.password,
            displayName: body.fullName,
          });
          uid = created.uid;
        }
      } else {
        const created = await adminAuth.createUser({
          email: syntheticEmail,
          password: body.password,
          displayName: body.fullName,
        });
        uid = created.uid;
      }

      await studentRef.update({
        uid,
        fullName: body.fullName,
        dob: dobTimestamp,
        gender: body.gender,
        universityEmail,
        otherEmail: body.otherEmail ?? null,
        phone: body.phone,
        faculty: body.faculty,
        emailVerified: false,
        status: "pending_verification",
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else {
      const createdUser = await adminAuth.createUser({
        email: syntheticEmail,
        password: body.password,
        displayName: body.fullName,
      });

      try {
        await studentRef.set({
          uid: createdUser.uid,
          fullName: body.fullName,
          dob: dobTimestamp,
          gender: body.gender,
          universityEmail,
          otherEmail: body.otherEmail ?? null,
          phone: body.phone,
          faculty: body.faculty,
          department: null,
          academicYear: null,
          enrollmentYear: null,
          emergencyContact: null,
          photoURL: null,
          emailVerified: false,
          status: "pending_verification",
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      } catch (err) {
        await adminAuth.deleteUser(createdUser.uid).catch(() => {});
        throw err;
      }
    }

    const code = await issueOtp(indexNo, "email_verification");
    await sendOtpEmail(universityEmail, code, "email_verification");

    return {
      indexNo,
      maskedEmail: maskEmail(universityEmail),
      otpExpiresInSec: OTP_TTL_SEC,
      resendAfterSec: OTP_COOLDOWN_SEC,
    };
  },
  { status: 201 }
);

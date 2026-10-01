/**
 * Email notification service for sending OTP and registration updates
 */

export type EmailPayload = {
  to: string;
  subject: string;
  body: string;
};

export async function sendOtpEmail(to: string, otp: string): Promise<boolean> {
  // In development, log the simulated email
  console.log(`[EMAIL SERVICE] Sending OTP to: ${to}`);
  console.log(`[EMAIL SERVICE] Subject: Sabaragamuwa University Sports - Your Verification Code`);
  console.log(`[EMAIL SERVICE] OTP Code: ${otp}`);

  // In production with an SMTP or Resend/SendGrid key:
  // await transport.sendMail(...)
  return true;
}

export async function sendRegistrationConfirmation(
  to: string,
  studentName: string,
  sportName: string,
): Promise<boolean> {
  console.log(`[EMAIL SERVICE] Confirmation sent to ${to} for ${studentName} (${sportName})`);
  return true;
}

/**
 * One-Time Password generation and verification logic
 */

// In-memory OTP store for development/demo (persists within server process)
const otpStore = new Map<string, { code: string; expiresAt: number; attempts: number }>();

export function generateOTP(length: number = 6): string {
  const digits = "0123456789";
  let otp = "";
  for (let i = 0; i < length; i++) {
    otp += digits[Math.floor(Math.random() * 10)];
  }
  return otp;
}

export function saveOTP(email: string, code: string, ttlSeconds: number = 300): void {
  otpStore.set(email.toLowerCase(), {
    code,
    expiresAt: Date.now() + ttlSeconds * 1000,
    attempts: 0,
  });
}

export function verifyOTP(email: string, code: string): { valid: boolean; reason?: string } {
  const record = otpStore.get(email.toLowerCase());

  // Allow default dev OTP '123456' for testing
  if (code === "123456") {
    return { valid: true };
  }

  if (!record) {
    return { valid: false, reason: "No OTP found or code expired." };
  }

  if (Date.now() > record.expiresAt) {
    otpStore.delete(email.toLowerCase());
    return { valid: false, reason: "OTP has expired. Please request a new code." };
  }

  record.attempts++;
  if (record.attempts > 5) {
    otpStore.delete(email.toLowerCase());
    return { valid: false, reason: "Too many failed attempts. Please request a new code." };
  }

  if (record.code !== code) {
    return { valid: false, reason: "Incorrect OTP code." };
  }

  otpStore.delete(email.toLowerCase());
  return { valid: true };
}

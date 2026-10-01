/**
 * Validation rules and regex patterns for Sabaragamuwa University sports portal
 */

export const INDEX_NUMBER_REGEX = /^\d{2}[A-Za-z]{2,4}\d{4}$/;
export const UNIVERSITY_EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@ms\.sab\.ac\.lk$/i;
export const SRI_LANKAN_PHONE_REGEX = /^(?:\+94|0)?7\d{8}$/;

export function isValidIndexNumber(index: string): boolean {
  return INDEX_NUMBER_REGEX.test(index.trim());
}

export function isValidUniversityEmail(email: string): boolean {
  return UNIVERSITY_EMAIL_REGEX.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  const clean = phone.replace(/[\s-]/g, "");
  return SRI_LANKAN_PHONE_REGEX.test(clean) || /^\d{9,10}$/.test(clean);
}

export function calculatePasswordStrength(password: string): number {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return score;
}

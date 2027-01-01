"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FloatingField from "@/components/ui/FloatingField";
import Dropdown from "@/components/ui/Dropdown";
import Button from "@/components/ui/Button";
import Icon from "@/components/icons/Icon";
import {
  INDEX_NO_REGEX,
  PHONE_9_DIGIT_REGEX,
  UNIVERSITY_EMAIL_REGEX,
} from "@/lib/contracts/auth";

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}

function meetsPasswordPolicy(password: string): boolean {
  if (password.length < 8 || password.length > 128) return false;
  let classes = 0;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/[a-z]/.test(password)) classes += 1;
  if (/\d/.test(password)) classes += 1;
  if (/[^A-Za-z0-9]/.test(password)) classes += 1;
  return classes >= 3;
}

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    index: "",
    dob: "",
    gender: "",
    universityEmail: "",
    otherEmail: "",
    phone: "",
    password: "",
    confirmPassword: "",
    terms: false,
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);

  const normalizedIndex = form.index.trim().toUpperCase();
  const normalizedEmail = form.universityEmail.trim().toLowerCase();
  const indexValid = INDEX_NO_REGEX.test(normalizedIndex);
  const msLocalMismatch =
    normalizedEmail.endsWith("@ms.sab.ac.lk") &&
    indexValid &&
    normalizedEmail.split("@")[0] !== normalizedIndex.toLowerCase();
  const universityEmailValid =
    UNIVERSITY_EMAIL_REGEX.test(normalizedEmail) && !msLocalMismatch;
  const passwordValid = meetsPasswordPolicy(form.password);
  const phoneValid = PHONE_9_DIGIT_REGEX.test(form.phone);

  const update = (field: keyof typeof form, value: string | boolean) => {
    setForm((current) => ({ ...current, [field]: value }));
    setServerError("");
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setServerError("");
    setFieldErrors({});

    const valid =
      form.fullName.trim().length >= 3 &&
      indexValid &&
      Boolean(form.dob) &&
      (form.gender === "Male" || form.gender === "Female") &&
      universityEmailValid &&
      phoneValid &&
      passwordValid &&
      form.password === form.confirmPassword &&
      form.terms;

    if (!valid) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          indexNo: normalizedIndex,
          dob: form.dob,
          gender: form.gender,
          universityEmail: normalizedEmail,
          otherEmail: form.otherEmail.trim() || null,
          phone: form.phone,
          password: form.password,
        }),
      });

      const json = (await res.json().catch(() => null)) as ApiEnvelope<{
        indexNo: string;
        maskedEmail: string;
      }> | null;

      if (!res.ok || !json?.ok || !json.data) {
        if (json?.error?.fields) {
          setFieldErrors(json.error.fields);
        }
        setServerError(
          json?.error?.message ?? "Registration failed. Please check your details and try again."
        );
        return;
      }

      router.push(
        `/verify?indexNo=${encodeURIComponent(json.data.indexNo)}&email=${encodeURIComponent(
          json.data.maskedEmail
        )}`
      );
    } catch {
      setServerError("Network error while creating your account. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full">
      <div className="mb-6">
        <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
          Student registration
        </span>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-slate-100">
          Create Your Profile
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Join the university sports community in minutes
        </p>
      </div>

      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {serverError}
        </div>
      )}

      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <FloatingField
          autoComplete="name"
          error={
            fieldErrors.fullName ||
            (submitted && form.fullName.trim().length < 3 ? "Please enter your full name" : "")
          }
          id="fullName"
          label="Full Name"
          onChange={(event) => update("fullName", event.target.value)}
          placeholder="Kasun Perera"
          required
          type="text"
          valid={form.fullName.trim().length >= 3 && !fieldErrors.fullName}
          value={form.fullName}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FloatingField
            autoCapitalize="characters"
            error={
              fieldErrors.indexNo || (submitted && !indexValid ? "Format: 22CIS0275" : "")
            }
            helper="University index number"
            id="indexNumber"
            label="Index Number"
            onChange={(event) => update("index", event.target.value.toUpperCase())}
            placeholder="22CIS0275"
            required
            type="text"
            valid={indexValid && !fieldErrors.indexNo}
            value={form.index}
          />

          <FloatingField
            error={
              fieldErrors.dob || (submitted && !form.dob ? "Date of birth is required" : "")
            }
            id="dob"
            label="Date of Birth"
            onChange={(event) => update("dob", event.target.value)}
            required
            type="date"
            valid={Boolean(form.dob) && !fieldErrors.dob}
            value={form.dob}
          />
        </div>

        <Dropdown
          error={
            fieldErrors.gender || (submitted && !form.gender ? "Please select your gender" : "")
          }
          fullWidth
          id="gender"
          label="Gender"
          onChange={(value) => update("gender", value)}
          options={[
            { value: "Male", label: "Male" },
            { value: "Female", label: "Female" },
          ]}
          placeholder="Select gender"
          required
          size="lg"
          value={form.gender}
        />

        <FloatingField
          autoComplete="email"
          error={
            fieldErrors.universityEmail ||
            (submitted && msLocalMismatch
              ? "For @ms.sab.ac.lk, the part before @ must match your index number"
              : submitted && !universityEmailValid
              ? "Must be a valid sab.ac.lk university email"
              : "")
          }
          helper="Your official university email (e.g. @ms.sab.ac.lk or faculty domain)"
          id="universityEmail"
          label="University Email"
          onChange={(event) => update("universityEmail", event.target.value)}
          placeholder="22cis0275@ms.sab.ac.lk"
          required
          type="email"
          valid={universityEmailValid && !fieldErrors.universityEmail}
          value={form.universityEmail}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FloatingField
            autoComplete="email"
            error={fieldErrors.otherEmail}
            helper="Optional backup email"
            id="otherEmail"
            label="Personal Email"
            onChange={(event) => update("otherEmail", event.target.value)}
            placeholder="kasun@gmail.com"
            type="email"
            value={form.otherEmail}
          />

          <FloatingField
            autoComplete="tel"
            error={
              fieldErrors.phone ||
              (submitted && !phoneValid ? "9 digits (e.g. 771234567)" : "")
            }
            id="phone"
            label="Mobile Number"
            onChange={(event) => update("phone", event.target.value.replace(/\D/g, "").slice(0, 9))}
            placeholder="771234567"
            prefix="+94"
            required
            type="tel"
            valid={phoneValid && !fieldErrors.phone}
            value={form.phone}
          />
        </div>

        <FloatingField
          action={
            <button
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="grid h-8 w-8 cursor-pointer place-items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              onClick={() => setShowPassword((visible) => !visible)}
              type="button"
            >
              <Icon name={showPassword ? "eye-off" : "eye"} size={17} />
            </button>
          }
          autoComplete="new-password"
          error={
            fieldErrors.password ||
            (submitted && !passwordValid
              ? "Min 8 chars with at least 3 of: uppercase, lowercase, digit, symbol"
              : "")
          }
          helper="Min 8 chars with 3 of: uppercase, lowercase, number, symbol"
          id="password"
          label="Password"
          onChange={(event) => update("password", event.target.value)}
          required
          type={showPassword ? "text" : "password"}
          valid={passwordValid && !fieldErrors.password}
          value={form.password}
        />

        <FloatingField
          autoComplete="new-password"
          error={
            submitted && form.password !== form.confirmPassword ? "Passwords do not match" : ""
          }
          id="confirmPassword"
          label="Confirm Password"
          onChange={(event) => update("confirmPassword", event.target.value)}
          required
          type="password"
          valid={form.confirmPassword.length > 0 && form.password === form.confirmPassword}
          value={form.confirmPassword}
        />

        <label className="mt-1 flex cursor-pointer items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
          <input
            checked={form.terms}
            className="mt-0.5 rounded border-slate-300 text-primary-700 focus:ring-primary-700"
            onChange={(event) => update("terms", event.target.checked)}
            required
            type="checkbox"
          />
          <span>I agree to the university sports regulations and code of conduct.</span>
        </label>

        <Button
          variant="primary"
          type="submit"
          disabled={submitting}
          className="mt-3 w-full justify-center"
        >
          <span>{submitting ? "Registering..." : "Register & Send OTP"}</span>
          {!submitting && <Icon name="arrow" size={17} />}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Already registered?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary-700 hover:underline dark:text-primary-400"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}

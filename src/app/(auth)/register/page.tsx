"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FloatingField from "@/components/ui/FloatingField";
import DatePickerField from "@/components/ui/DatePickerField";
import Dropdown from "@/components/ui/Dropdown";
import Button from "@/components/ui/Button";
import IconButton from "@/components/ui/IconButton";
import Icon from "@/components/icons/Icon";
import {
  GENDERS,
  INDEX_NO_REGEX,
  normalizeIndexNo,
  PHONE_9_DIGIT_REGEX,
  SUSL_FACULTIES,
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

const FACULTY_OPTIONS = SUSL_FACULTIES.map((faculty) => ({
  value: faculty,
  label: faculty,
}));

const GENDER_OPTIONS = GENDERS.map((gender) => ({
  value: gender,
  label: gender,
}));

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: "",
    index: "",
    dob: "",
    faculty: "",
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
  const [passwordFocused, setPasswordFocused] = useState(false);
  const maxDobDate = useMemo(() => new Date(), []);

  const normalizedIndex = normalizeIndexNo(form.index);
  const normalizedEmail = form.universityEmail.trim().toLowerCase();
  const indexValid = INDEX_NO_REGEX.test(normalizedIndex) && !normalizedIndex.includes("..");
  const msLocalMismatch =
    normalizedEmail.endsWith("@ms.sab.ac.lk") &&
    indexValid &&
    normalizedEmail.split("@")[0].replace(/[^a-z0-9]/g, "") !==
      normalizedIndex.toLowerCase().replace(/[^a-z0-9]/g, "");
  const universityEmailValid =
    UNIVERSITY_EMAIL_REGEX.test(normalizedEmail) && !msLocalMismatch;
  const phoneValid = PHONE_9_DIGIT_REGEX.test(form.phone);
  const passwordRules = [
    { key: "length", label: "8+ characters", met: form.password.length >= 8 },
    { key: "uppercase", label: "Uppercase letter", met: /[A-Z]/.test(form.password) },
    { key: "number", label: "Number (0-9)", met: /\d/.test(form.password) },
    { key: "symbol", label: "Special symbol", met: /[^A-Za-z0-9]/.test(form.password) },
  ];
  const passwordStrength =
    (/[A-Z]/.test(form.password) ? 1 : 0) +
    (/[a-z]/.test(form.password) ? 1 : 0) +
    (/\d/.test(form.password) ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(form.password) ? 1 : 0);
  const passwordValid =
    form.password.length >= 8 && form.password.length <= 128 && passwordStrength >= 3;
  const showPasswordFeedback = passwordFocused;

  const update = (field: keyof typeof form, value: string | boolean) => {
    setForm((current) => ({ ...current, [field]: value }));
    setServerError("");
    const errorKey = field === "index" ? "indexNo" : field;
    setFieldErrors((prev) => {
      if (!prev[errorKey]) return prev;
      const next = { ...prev };
      delete next[errorKey];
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
      Boolean(form.faculty) &&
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
          faculty: form.faculty,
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

      <form className="flex flex-col gap-4" noValidate onSubmit={handleSubmit}>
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
            autoCorrect="off"
            error={
              fieldErrors.indexNo ||
              (submitted && !indexValid
                ? !normalizedIndex
                  ? "Please enter your index number"
                  : "Use letters, numbers, hyphens, slashes, or dots only"
                : "")
            }
            helper="University index number"
            id="indexNumber"
            label="Index Number"
            onChange={(event) => update("index", event.target.value.toUpperCase())}
            placeholder="e.g. 22CIS0275 or 20/AG/1045"
            required
            spellCheck={false}
            type="text"
            valid={indexValid && !fieldErrors.indexNo}
            value={form.index}
          />

          <DatePickerField
            autoComplete="bday"
            error={
              fieldErrors.dob || (submitted && !form.dob ? "Date of birth is required" : "")
            }
            id="dob"
            label="Date of Birth"
            maxDate={maxDobDate}
            onChange={(value) => update("dob", value)}
            required
            valid={Boolean(form.dob) && !fieldErrors.dob}
            value={form.dob}
            view="years"
          />
        </div>

        <Dropdown
          error={
            fieldErrors.faculty || (submitted && !form.faculty ? "Please select your faculty" : "")
          }
          fullWidth
          id="faculty"
          label="Faculty"
          onChange={(value) => update("faculty", value)}
          options={FACULTY_OPTIONS}
          placeholder="Select your faculty"
          required
          size="lg"
          value={form.faculty}
        />

        <Dropdown
          error={
            fieldErrors.gender || (submitted && !form.gender ? "Please select your gender" : "")
          }
          fullWidth
          id="gender"
          label="Gender"
          onChange={(value) => update("gender", value)}
          options={GENDER_OPTIONS}
          placeholder="Select gender"
          required
          size="lg"
          value={form.gender}
        />

        <FloatingField
          autoComplete="email"
          error={
            fieldErrors.universityEmail ||
            (submitted && !universityEmailValid
              ? msLocalMismatch
                ? "For @ms.sab.ac.lk addresses, the part before @ must match your index number"
                : "Must be a valid sab.ac.lk university email"
              : "")
          }
          helper="Your official university email"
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
            error={fieldErrors.otherEmail || ""}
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
            inputMode="tel"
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

        <div className="flex flex-col gap-2">
          <FloatingField
            action={
              <IconButton
                label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                <Icon name={showPassword ? "eye-off" : "eye"} size={17} />
              </IconButton>
            }
            aria-describedby="password-requirements"
            autoComplete="new-password"
            error={
              fieldErrors.password ||
              (submitted && !passwordValid ? "Min 8 chars with at least 3 requirements" : "")
            }
            helper={showPasswordFeedback ? undefined : "Meet at least 3 of 4 requirements"}
            id="password"
            label="Password"
            onBlur={() => setPasswordFocused(false)}
            onChange={(event) => update("password", event.target.value)}
            onFocus={() => setPasswordFocused(true)}
            required
            type={showPassword ? "text" : "password"}
            valid={passwordValid && !fieldErrors.password}
            value={form.password}
          />

          {showPasswordFeedback && (
            <ul
              className="grid grid-cols-1 gap-x-4 gap-y-1.5 px-1 min-[380px]:grid-cols-2"
              id="password-requirements"
            >
              {passwordRules.map((rule) => {
                const showMissingError = submitted && !passwordValid && !rule.met;

                return (
                  <li
                    className={`flex items-center gap-1.5 text-xs leading-tight transition-colors duration-150 ease-out motion-reduce:transition-none ${
                      rule.met
                        ? "font-medium text-green-700 dark:text-green-400"
                        : showMissingError
                        ? "text-red-600 dark:text-red-400"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                    key={rule.key}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full border transition-colors duration-150 ease-out motion-reduce:transition-none ${
                        rule.met
                          ? "border-transparent bg-green-600/10 text-green-600 dark:bg-green-500/15 dark:text-green-400"
                          : showMissingError
                          ? "border-red-600/60 dark:border-red-500/60"
                          : "border-slate-300 dark:border-slate-600"
                      }`}
                    >
                      {rule.met && <Icon name="check" size={11} />}
                    </span>
                    <span>
                      {rule.label}
                      <span className="sr-only">{rule.met ? " (met)" : " (not met)"}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <FloatingField
          autoComplete="new-password"
          error={submitted && form.password !== form.confirmPassword ? "Passwords do not match" : ""}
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
          <span>
            I agree to the university sports regulations and code of conduct.
          </span>
        </label>
        {submitted && !form.terms && (
          <span role="alert" className="-mt-2 px-1 text-xs text-red-600 dark:text-red-400">
            Please agree to the university sports regulations to continue
          </span>
        )}

        <Button
          variant="primary"
          type="submit"
          disabled={submitting}
          className="mt-3 w-full justify-center"
        >
          <span>{submitting ? "Creating Account..." : "Register & Send Code"}</span>
          {!submitting && <Icon name="arrow" size={17} />}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Already registered?{" "}
        <Link href="/login" className="font-semibold text-primary-700 hover:underline dark:text-primary-400">
          Log in
        </Link>
      </p>
    </div>
  );
}

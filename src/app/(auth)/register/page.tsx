"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FloatingField from "@/components/ui/FloatingField";
import Button from "@/components/ui/Button";
import Icon from "@/components/icons/Icon";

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
  const [showPassword, setShowPassword] = useState(false);

  const indexValid = /^\d{2}[A-Za-z]{2,4}\d{4}$/.test(form.index);
  const universityEmailValid = /^[A-Za-z0-9._%+-]+@ms\.sab\.ac\.lk$/i.test(form.universityEmail);
  const passwordChecks = [
    form.password.length >= 8,
    /[A-Z]/.test(form.password),
    /\d/.test(form.password),
    /[^A-Za-z0-9]/.test(form.password),
  ];
  const passwordStrength = passwordChecks.filter(Boolean).length;
  const passwordValid = passwordStrength >= 3;

  const update = (field: keyof typeof form, value: string | boolean) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const valid =
      form.fullName.trim().length > 2 &&
      indexValid &&
      form.dob &&
      form.gender &&
      universityEmailValid &&
      /^\d{9}$/.test(form.phone) &&
      passwordValid &&
      form.password === form.confirmPassword &&
      form.terms;

    if (valid) {
      router.push(`/verify?email=${encodeURIComponent(form.universityEmail)}`);
    }
  };

  return (
    <div className="w-full">
      <div className="mb-6">
        <span className="text-[12px] font-bold uppercase tracking-widest text-primary-700 dark:text-primary-400">
          Student registration
        </span>
        <h1 className="mt-2 text-[30px] font-extrabold leading-[1.12] tracking-[-0.02em] text-slate-900 dark:text-slate-100">
          Create Your Account
        </h1>
        <p className="mt-2 text-[13px] font-normal leading-snug text-slate-500 dark:text-slate-400">
          Register with your university details to access the Sports Portal
        </p>
      </div>

      <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FloatingField
            autoComplete="name"
            error={submitted && form.fullName.trim().length <= 2 ? "Please enter your full name" : ""}
            id="fullName"
            label="Full Name"
            onChange={(event) => update("fullName", event.target.value)}
            placeholder="Kasun Perera"
            required
            type="text"
            valid={form.fullName.trim().length > 2}
            value={form.fullName}
          />

          <FloatingField
            autoCapitalize="characters"
            error={submitted && !indexValid ? "Format: 22CIS0275" : ""}
            helper="Your official university index number"
            id="indexNumber"
            label="Index Number"
            onChange={(event) => update("index", event.target.value.toUpperCase())}
            placeholder="22CIS0275"
            required
            type="text"
            valid={indexValid}
            value={form.index}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FloatingField
            error={submitted && !form.dob ? "Date of birth is required" : ""}
            id="dob"
            label="Date of Birth"
            onChange={(event) => update("dob", event.target.value)}
            required
            type="date"
            valid={Boolean(form.dob)}
            value={form.dob}
          />

          <div className="relative">
            <span className="pointer-events-none absolute -top-2 left-2.5 z-10 bg-white px-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              Gender
            </span>
            <div className="grid h-12 grid-cols-2 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              {(["Male", "Female"] as const).map((option, idx) => {
                const active = form.gender === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => update("gender", option)}
                    className={`cursor-pointer text-[13px] font-medium transition-colors ${
                      idx === 0 ? "border-r border-slate-200 dark:border-slate-700" : ""
                    } ${
                      active
                        ? "bg-primary-50 font-semibold text-primary-800 dark:bg-primary-950/70 dark:text-primary-300"
                        : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/60"
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
            {submitted && !form.gender && (
              <p className="mt-1 text-[11px] text-red-600">Please select your gender</p>
            )}
          </div>
        </div>

        <FloatingField
          autoComplete="email"
          error={submitted && !universityEmailValid ? "Must end in @ms.sab.ac.lk" : ""}
          helper="Must end in @ms.sab.ac.lk — used for OTP verification"
          id="universityEmail"
          label="University Email"
          onChange={(event) => update("universityEmail", event.target.value)}
          placeholder="22cis0275@ms.sab.ac.lk"
          required
          type="email"
          valid={universityEmailValid}
          value={form.universityEmail}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FloatingField
            autoComplete="email"
            id="otherEmail"
            label="Other Email (optional)"
            onChange={(event) => update("otherEmail", event.target.value)}
            placeholder="kasun@gmail.com"
            type="email"
            value={form.otherEmail}
          />

          <FloatingField
            autoComplete="tel"
            error={submitted && !/^\d{9}$/.test(form.phone) ? "9 digits (e.g. 771234567)" : ""}
            id="phone"
            label="Phone Number"
            onChange={(event) => update("phone", event.target.value.replace(/\D/g, "").slice(0, 9))}
            placeholder="771234567"
            prefix="+94"
            required
            type="tel"
            valid={/^\d{9}$/.test(form.phone)}
            value={form.phone}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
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
              error={submitted && !passwordValid ? "Min 8 chars with uppercase & number" : ""}
              id="password"
              label="Password"
              onChange={(event) => update("password", event.target.value)}
              required
              type={showPassword ? "text" : "password"}
              valid={passwordValid}
              value={form.password}
            />
            <div className="flex items-start justify-between gap-2 px-0.5">
              <div className="mt-1 grid flex-1 grid-cols-4 gap-1.5">
                {passwordChecks.map((met, i) => (
                  <span
                    key={i}
                    className={`h-[3px] w-full rounded-full transition-colors ${
                      met
                        ? "bg-primary-700 dark:bg-primary-400"
                        : "bg-slate-200 dark:bg-slate-700"
                    }`}
                  />
                ))}
              </div>
              <span className="shrink-0 text-right text-[10px] leading-[1.1] text-slate-400 dark:text-slate-500">
                Enter
                <br />
                password
              </span>
            </div>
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
        </div>

        <label className="mt-0.5 flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <input
            checked={form.terms}
            className="rounded border-slate-300 text-primary-700 focus:ring-primary-700"
            onChange={(event) => update("terms", event.target.checked)}
            required
            type="checkbox"
          />
          <span>
            I agree to the{" "}
            <Link
              href="#terms"
              className="font-medium text-primary-700 hover:underline dark:text-primary-400"
            >
              Terms &amp; Privacy Policy
            </Link>
          </span>
        </label>

        <Button variant="primary" type="submit" className="mt-1 w-full justify-center">
          <span>Register &amp; Send OTP</span>
          <Icon name="arrow" size={17} />
        </Button>
      </form>

      <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
        Already verified?{" "}
        <Link href="/login" className="font-semibold text-primary-700 hover:underline dark:text-primary-400">
          Log in
        </Link>
      </p>
    </div>
  );
}
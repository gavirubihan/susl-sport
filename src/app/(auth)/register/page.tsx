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
  const passwordStrength = [
    form.password.length >= 8,
    /[A-Z]/.test(form.password),
    /\d/.test(form.password),
    /[^A-Za-z0-9]/.test(form.password),
  ].filter(Boolean).length;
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

      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FloatingField
            autoCapitalize="characters"
            error={submitted && !indexValid ? "Format: 22CIS0275" : ""}
            helper="University index number"
            id="indexNumber"
            label="Index Number"
            onChange={(event) => update("index", event.target.value.toUpperCase())}
            placeholder="22CIS0275"
            required
            type="text"
            valid={indexValid}
            value={form.index}
          />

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
        </div>

        <div className="relative">
          <label
            htmlFor="gender"
            className="pointer-events-none absolute -top-2 left-2.5 bg-white px-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-900 dark:text-slate-400"
          >
            Gender
          </label>
          <select
            id="gender"
            className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer"
            onChange={(event) => update("gender", event.target.value)}
            required
            value={form.gender}
          >
            <option value="">Select gender</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </select>
        </div>

        <FloatingField
          autoComplete="email"
          error={submitted && !universityEmailValid ? "Must end in @ms.sab.ac.lk" : ""}
          helper="Your official university email"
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
            error={submitted && !/^\d{9}$/.test(form.phone) ? "9 digits (e.g. 771234567)" : ""}
            id="phone"
            label="Mobile Number"
            onChange={(event) => update("phone", event.target.value.replace(/\D/g, "").slice(0, 9))}
            placeholder="771234567"
            prefix="+94"
            required
            type="tel"
            valid={/^\d{9}$/.test(form.phone)}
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
          error={submitted && !passwordValid ? "Min 8 chars with uppercase & number" : ""}
          helper="Use 8+ characters with uppercase and numbers"
          id="password"
          label="Password"
          onChange={(event) => update("password", event.target.value)}
          required
          type={showPassword ? "text" : "password"}
          valid={passwordValid}
          value={form.password}
        />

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

        <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer dark:text-slate-400 mt-1">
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

        <Button variant="primary" type="submit" className="mt-3 w-full justify-center">
          <span>Register &amp; Send OTP</span>
          <Icon name="arrow" size={17} />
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

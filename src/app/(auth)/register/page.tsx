"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AirDatepicker from "air-datepicker";
import localeEn from "air-datepicker/locale/en";
import "air-datepicker/air-datepicker.css";
import FloatingField from "@/components/ui/FloatingField";
import Dropdown from "@/components/ui/Dropdown";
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
  const [passwordFocused, setPasswordFocused] = useState(false);
  const dobWrapperRef = useRef<HTMLDivElement>(null);
  const dobPickerRef = useRef<AirDatepicker<HTMLInputElement> | null>(null);

  useEffect(() => {
    const input = dobWrapperRef.current?.querySelector("input");
    if (!input) return;

    const picker = new AirDatepicker(input, {
      classes: "susl-datepicker",
      locale: localeEn,
      dateFormat: "yyyy-MM-dd",
      view: "years",
      maxDate: new Date(),
      autoClose: true,
      position: "bottom left",
      onSelect({ formattedDate }) {
        const value = typeof formattedDate === "string" ? formattedDate : "";
        setForm((current) => ({ ...current, dob: value }));
      },
    });

    dobPickerRef.current = picker;
    return () => {
      picker.destroy();
      dobPickerRef.current = null;
    };
  }, []);

  const indexValid = /^\d{2}[A-Za-z]{2,4}\d{4}$/.test(form.index);
  const universityEmailValid = /^[A-Za-z0-9._%+-]+@ms\.sab\.ac\.lk$/i.test(form.universityEmail);
  const passwordRules = [
    { key: "length", label: "8+ characters", met: form.password.length >= 8 },
    { key: "uppercase", label: "Uppercase letter", met: /[A-Z]/.test(form.password) },
    { key: "number", label: "Number (0-9)", met: /\d/.test(form.password) },
    { key: "symbol", label: "Special symbol", met: /[^A-Za-z0-9]/.test(form.password) },
  ];
  const passwordStrength = passwordRules.filter((rule) => rule.met).length;
  const passwordValid = passwordStrength >= 3;
  const showPasswordFeedback = passwordFocused;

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

          <div ref={dobWrapperRef}>
            <FloatingField
              action={
                <button
                  aria-label="Open date of birth picker"
                  className="grid h-8 w-8 cursor-pointer place-items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  onClick={() => {
                    const picker = dobPickerRef.current;
                    if (!picker) return;
                    if (picker.visible) {
                      picker.hide();
                    } else {
                      picker.show();
                    }
                  }}
                  type="button"
                >
                  <Icon name="calendar" size={16} />
                </button>
              }
              autoComplete="bday"
              className="[&_input]:cursor-pointer"
              error={submitted && !form.dob ? "Date of birth is required" : ""}
              id="dob"
              label="Date of Birth"
              onChange={() => {}}
              placeholder="YYYY-MM-DD"
              readOnly
              required
              type="text"
              valid={Boolean(form.dob)}
              value={form.dob}
            />
          </div>
        </div>

        <Dropdown
          error={submitted && !form.gender ? "Please select your gender" : ""}
          fullWidth
          id="gender"
          label="Gender"
          onChange={(value) => update("gender", value)}
          options={[
            { value: "Male", label: "Male" },
            { value: "Female", label: "Female" },
            { value: "Other", label: "Other" },
          ]}
          placeholder="Select gender"
          required
          size="lg"
          value={form.gender}
        />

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

        <div className="flex flex-col gap-2">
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
            aria-describedby="password-requirements"
            autoComplete="new-password"
            error={submitted && !passwordValid ? "Min 8 chars with uppercase & number" : ""}
            helper={showPasswordFeedback ? undefined : "Meet at least 3 of 4 requirements"}
            id="password"
            label="Password"
            onBlur={() => setPasswordFocused(false)}
            onChange={(event) => update("password", event.target.value)}
            onFocus={() => setPasswordFocused(true)}
            required
            type={showPassword ? "text" : "password"}
            valid={passwordValid}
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
                    className={`flex items-center gap-1.5 text-[11px] leading-tight transition-colors duration-150 ease-out motion-reduce:transition-none ${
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
          <span>Register &amp; Send Code</span>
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

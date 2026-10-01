"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/icons/Icon";
import Button from "@/components/ui/Button";

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!domain) return "your university email";
  return `${name.slice(0, Math.min(5, name.length))}${"*".repeat(Math.max(3, name.length - 5))}@${domain}`;
}

export default function VerifyPage() {
  const router = useRouter();
  const [email, setEmail] = useState("22cis0275@ms.sab.ac.lk");
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [seconds, setSeconds] = useState(45);
  const [error, setError] = useState(false);
  const [success, setSuccess] = useState(false);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const code = digits.join("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const paramEmail = new URLSearchParams(window.location.search).get("email");
      if (paramEmail) setEmail(paramEmail);
    }
  }, []);

  useEffect(() => {
    if (seconds <= 0 || success) return;
    const timer = window.setInterval(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearInterval(timer);
  }, [seconds, success]);

  const verify = () => {
    if (code.length < 6) return;
    if (code === "123456") {
      setError(false);
      setSuccess(true);
      window.setTimeout(() => router.push("/login?verified=1"), 1800);
    } else {
      setError(true);
    }
  };

  useEffect(() => {
    if (code.length === 6) verify();
  }, [code]);

  const setDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    setDigits((current) => current.map((item, itemIndex) => (itemIndex === index ? digit : item)));
    setError(false);
    if (digit && index < 5) inputs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const nextDigits = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) {
      nextDigits[i] = pasted[i];
    }
    setDigits(nextDigits);
    const nextIndex = Math.min(pasted.length, 5);
    inputs.current[nextIndex]?.focus();
  };

  if (success) {
    return (
      <div className="flex flex-col items-center text-center p-6 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm">
        <span className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
          <Icon name="check" size={34} />
        </span>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Account verified!
        </h1>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          Your university sports account is now active. Redirecting you to login...
        </p>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col items-center text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
        <Icon name="shield" size={24} />
      </div>

      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
        Verify your email
      </h1>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        We sent a 6-digit code to{" "}
        <strong className="font-semibold text-slate-700 dark:text-slate-300">
          {maskEmail(email)}
        </strong>
      </p>
      <p className="mt-1 text-[11px] text-slate-400">
        (For demo testing, enter: <code className="font-mono text-primary font-bold">123456</code>)
      </p>

      {error && (
        <div className="mt-4 w-full rounded-lg bg-red-50 p-2.5 text-xs font-semibold text-red-700 border border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900">
          Invalid verification code. Please try again or resend.
        </div>
      )}

      <form
        className="mt-6 flex w-full flex-col items-center gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          verify();
        }}
      >
        <div className="flex justify-center gap-2 sm:gap-3">
          {digits.map((digit, index) => (
            <input
              aria-label={`Digit ${index + 1}`}
              className="h-12 w-11 rounded-lg border border-slate-200 text-center text-lg font-bold text-slate-900 shadow-xs transition-all focus:border-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-700/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              key={index}
              maxLength={1}
              onChange={(event) => setDigit(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              onPaste={handlePaste}
              ref={(element) => {
                inputs.current[index] = element;
              }}
              type="text"
              value={digit}
            />
          ))}
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          {seconds > 0 ? (
            <span>Resend code in {seconds}s</span>
          ) : (
            <button
              className="font-semibold text-primary-700 hover:underline cursor-pointer dark:text-primary-400"
              onClick={() => {
                setSeconds(45);
                setError(false);
              }}
              type="button"
            >
              Resend OTP
            </button>
          )}
        </div>

        <Button
          variant="primary"
          type="submit"
          disabled={code.length !== 6}
          className="w-full justify-center"
        >
          Verify &amp; Continue
        </Button>
      </form>

      <Link
        href="/register"
        className="mt-6 text-xs text-slate-500 hover:text-slate-800 hover:underline cursor-pointer dark:text-slate-400 dark:hover:text-slate-200"
      >
        Wrong email? Go back and edit
      </Link>
    </div>
  );
}

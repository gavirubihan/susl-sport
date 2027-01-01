"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FloatingField from "@/components/ui/FloatingField";
import Button from "@/components/ui/Button";
import Icon from "@/components/icons/Icon";
import { INDEX_NO_REGEX } from "@/lib/contracts/auth";

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: {
      attemptsLeft?: number;
      retryAfterSeconds?: number;
    };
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

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [indexNo, setIndexNo] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [seconds]);

  const sendOtp = async (isResend: boolean) => {
    const normalized = indexNo.trim().toUpperCase();
    if (!INDEX_NO_REGEX.test(normalized)) {
      setErrorMsg("Enter a valid index number (e.g. 22CIS0275).");
      return;
    }

    if (isResend) {
      setResending(true);
    } else {
      setSubmitting(true);
    }
    setErrorMsg("");
    setInfoMsg("");

    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          indexNo: normalized,
          purpose: "password_reset",
        }),
      });
      const json = (await res.json().catch(() => null)) as ApiEnvelope<{
        cooldownSeconds?: number;
      }> | null;

      if (!res.ok || !json?.ok) {
        const retryAfter = json?.error?.details?.retryAfterSeconds;
        if (typeof retryAfter === "number" && retryAfter > 0) {
          setSeconds(retryAfter);
        }
        setErrorMsg(json?.error?.message ?? "Unable to send reset code right now.");
        return;
      }

      setIndexNo(normalized);
      setStep(2);
      setSeconds(json.data?.cooldownSeconds ?? 45);
      setInfoMsg(
        "If an active account matches this index number, a 6-digit reset code has been sent to its university email."
      );
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
      setResending(false);
    }
  };

  const handleRequestSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendOtp(false);
  };

  const handleResetSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMsg("");

    const trimmedCode = code.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      setErrorMsg("Please enter the 6-digit verification code.");
      return;
    }
    if (!meetsPasswordPolicy(newPassword)) {
      setErrorMsg(
        "Password must be at least 8 characters and include at least 3 of: uppercase, lowercase, digit, symbol."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          indexNo: indexNo.trim().toUpperCase(),
          purpose: "password_reset",
          code: trimmedCode,
          newPassword,
        }),
      });
      const json = (await res.json().catch(() => null)) as ApiEnvelope<{
        reset?: boolean;
      }> | null;

      if (!res.ok || !json?.ok) {
        const attemptsLeft = json?.error?.details?.attemptsLeft;
        const baseMsg = json?.error?.message ?? "Could not reset password. Please check your code.";
        setErrorMsg(
          typeof attemptsLeft === "number"
            ? `${baseMsg} (${attemptsLeft} attempt${attemptsLeft === 1 ? "" : "s"} remaining)`
            : baseMsg
        );
        return;
      }

      router.push("/login?reset=1");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 2) {
    return (
      <div className="w-full">
        <div className="mb-6">
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
            Account recovery
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-slate-100">
            Enter Reset Code
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Index number: <strong className="text-slate-700 dark:text-slate-200">{indexNo}</strong>
          </p>
        </div>

        {infoMsg && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            {infoMsg}
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        <form className="flex flex-col gap-4" onSubmit={handleResetSubmit}>
          <FloatingField
            id="resetOtpCode"
            inputMode="numeric"
            label="6-Digit Verification Code"
            maxLength={6}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
              setErrorMsg("");
            }}
            placeholder="123456"
            required
            type="text"
            value={code}
          />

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
            helper="Min 8 chars with 3 of: uppercase, lowercase, number, symbol"
            id="resetNewPassword"
            label="New Password"
            onChange={(e) => {
              setNewPassword(e.target.value);
              setErrorMsg("");
            }}
            required
            type={showPassword ? "text" : "password"}
            valid={meetsPasswordPolicy(newPassword)}
            value={newPassword}
          />

          <FloatingField
            autoComplete="new-password"
            id="resetConfirmPassword"
            label="Confirm New Password"
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setErrorMsg("");
            }}
            required
            type="password"
            valid={confirmPassword.length > 0 && newPassword === confirmPassword}
            value={confirmPassword}
          />

          <Button
            variant="primary"
            type="submit"
            disabled={submitting}
            className="mt-2 w-full justify-center"
          >
            {submitting ? "Resetting password..." : "Reset Password"}
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <button
            className="cursor-pointer hover:text-slate-800 hover:underline dark:hover:text-slate-200"
            onClick={() => {
              setStep(1);
              setCode("");
              setErrorMsg("");
              setInfoMsg("");
            }}
            type="button"
          >
            Change index number
          </button>
          {seconds > 0 ? (
            <span>Resend in {seconds}s</span>
          ) : (
            <button
              className="cursor-pointer font-semibold text-primary-700 hover:underline disabled:opacity-50 dark:text-primary-400"
              disabled={resending}
              onClick={() => void sendOtp(true)}
              type="button"
            >
              {resending ? "Sending..." : "Resend Code"}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
          Account recovery
        </span>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-slate-100">
          Reset Password
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Enter your university index number to receive a 6-digit password reset code.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      <form className="flex flex-col gap-4" onSubmit={handleRequestSubmit}>
        <FloatingField
          autoCapitalize="characters"
          autoComplete="username"
          id="recoveryIndex"
          label="Index Number"
          onChange={(e) => {
            setIndexNo(e.target.value.toUpperCase());
            setErrorMsg("");
          }}
          placeholder="22CIS0275"
          required
          type="text"
          value={indexNo}
        />

        <Button
          variant="primary"
          type="submit"
          disabled={submitting}
          className="mt-2 w-full justify-center"
        >
          {submitting ? "Sending code..." : "Send Reset Code"}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Remember your password?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary-700 hover:underline dark:text-primary-400"
        >
          Back to login
        </Link>
      </p>
    </div>
  );
}

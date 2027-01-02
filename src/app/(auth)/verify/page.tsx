"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/icons/Icon";
import Button from "@/components/ui/Button";
import FloatingField from "@/components/ui/FloatingField";
import { INDEX_NO_REGEX, normalizeIndexNo } from "@/lib/contracts/auth";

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

export default function VerifyPage() {
  const router = useRouter();
  const [indexNo, setIndexNo] = useState("");
  const [hasUrlIndex, setHasUrlIndex] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState("");
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [seconds, setSeconds] = useState(45);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [success, setSuccess] = useState(false);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const verifyingRef = useRef(false);
  const code = digits.join("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const paramIndex = params.get("indexNo");
      const paramEmail = params.get("email");
      if (paramIndex) {
        setIndexNo(normalizeIndexNo(paramIndex));
        setHasUrlIndex(true);
      }
      if (paramEmail) {
        setMaskedEmail(paramEmail);
      }
    }
  }, []);

  useEffect(() => {
    if (seconds <= 0 || success) return;
    const timer = window.setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [seconds, success]);

  const verify = useCallback(async () => {
    const normalized = normalizeIndexNo(indexNo);
    if (!INDEX_NO_REGEX.test(normalized) || normalized.includes("..")) {
      setErrorMsg("Please enter a valid index number.");
      return;
    }
    if (code.length !== 6 || verifyingRef.current || success) return;

    verifyingRef.current = true;
    setVerifying(true);
    setErrorMsg("");
    setInfoMsg("");

    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          indexNo: normalized,
          purpose: "email_verification",
          code,
        }),
      });

      const json = (await res.json().catch(() => null)) as ApiEnvelope<{
        verified?: boolean;
      }> | null;

      if (!res.ok || !json?.ok) {
        const attemptsLeft = json?.error?.details?.attemptsLeft;
        const baseMsg = json?.error?.message ?? "Invalid verification code. Please try again.";
        setErrorMsg(
          typeof attemptsLeft === "number"
            ? `${baseMsg} (${attemptsLeft} attempt${attemptsLeft === 1 ? "" : "s"} remaining)`
            : baseMsg
        );
        return;
      }

      setSuccess(true);
      window.setTimeout(() => router.push("/login?verified=1"), 1600);
    } catch {
      setErrorMsg("Network error while verifying code. Please try again.");
    } finally {
      verifyingRef.current = false;
      setVerifying(false);
    }
  }, [code, indexNo, router, success]);

  useEffect(() => {
    const normalizedVerifyIndex = normalizeIndexNo(indexNo);
    if (
      code.length === 6 &&
      INDEX_NO_REGEX.test(normalizedVerifyIndex) &&
      !normalizedVerifyIndex.includes("..")
    ) {
      void verify();
    }
  }, [code, indexNo, verify]);

  const handleResend = async () => {
    const normalized = normalizeIndexNo(indexNo);
    if (!INDEX_NO_REGEX.test(normalized) || normalized.includes("..")) {
      setErrorMsg("Please enter a valid index number before requesting a new code.");
      return;
    }
    setResending(true);
    setErrorMsg("");
    setInfoMsg("");

    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          indexNo: normalized,
          purpose: "email_verification",
        }),
      });
      const json = (await res.json().catch(() => null)) as ApiEnvelope<{
        maskedEmail?: string;
        cooldownSeconds?: number;
      }> | null;

      if (!res.ok || !json?.ok) {
        const retryAfter = json?.error?.details?.retryAfterSeconds;
        if (typeof retryAfter === "number" && retryAfter > 0) {
          setSeconds(retryAfter);
        }
        setErrorMsg(json?.error?.message ?? "Could not resend verification code.");
        return;
      }

      if (json.data?.maskedEmail) {
        setMaskedEmail(json.data.maskedEmail);
      }
      setDigits(["", "", "", "", "", ""]);
      setSeconds(json.data?.cooldownSeconds ?? 45);
      setInfoMsg("A new verification code has been sent to your university email.");
      inputs.current[0]?.focus();
    } catch {
      setErrorMsg("Network error while resending code. Please try again.");
    } finally {
      setResending(false);
    }
  };

  const setDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    setDigits((current) => current.map((item, itemIndex) => (itemIndex === index ? digit : item)));
    setErrorMsg("");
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
    setErrorMsg("");
    const nextIndex = Math.min(pasted.length, 5);
    inputs.current[nextIndex]?.focus();
  };

  if (success) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-700 dark:bg-slate-800">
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
    <div className="flex w-full flex-col items-center text-center">
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
        <Icon name="shield" size={24} />
      </div>

      <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
        Verify your email
      </h1>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        We sent a 6-digit code to{" "}
        <strong className="font-semibold text-slate-700 dark:text-slate-300">
          {maskedEmail || "your university email"}
        </strong>
      </p>

      {infoMsg && (
        <div className="mt-4 w-full rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          {infoMsg}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 w-full rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      <form
        className="mt-6 flex w-full flex-col items-center gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          void verify();
        }}
      >
        {!hasUrlIndex && (
          <div className="w-full text-left">
            <FloatingField
              autoCapitalize="characters"
              id="verifyIndexNo"
              label="Index Number"
              onChange={(event) => {
                setIndexNo(event.target.value.toUpperCase());
                setErrorMsg("");
              }}
              placeholder="22CIS0275"
              required
              type="text"
              value={indexNo}
            />
          </div>
        )}

        <div className="flex justify-center gap-2 sm:gap-3">
          {digits.map((digit, index) => (
            <input
              aria-label={`Digit ${index + 1}`}
              className="h-12 w-11 rounded-lg border border-slate-200 text-center text-lg font-bold text-slate-900 shadow-xs transition-all focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
              inputMode="numeric"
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
              className="cursor-pointer font-semibold text-primary-700 hover:underline disabled:opacity-50 dark:text-primary-400"
              disabled={resending}
              onClick={() => void handleResend()}
              type="button"
            >
              {resending ? "Sending..." : "Resend Code"}
            </button>
          )}
        </div>

        <Button
          variant="primary"
          type="submit"
          disabled={
            code.length !== 6 ||
            verifying ||
            !INDEX_NO_REGEX.test(normalizeIndexNo(indexNo)) ||
            normalizeIndexNo(indexNo).includes("..")
          }
          className="w-full justify-center"
        >
          {verifying ? "Verifying..." : "Verify & Continue"}
        </Button>
      </form>

      <Link
        href="/register"
        className="mt-6 cursor-pointer text-xs text-slate-500 hover:text-slate-800 hover:underline dark:text-slate-400 dark:hover:text-slate-200"
      >
        Wrong email? Go back and edit
      </Link>
    </div>
  );
}

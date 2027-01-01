"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FloatingField from "@/components/ui/FloatingField";
import Button from "@/components/ui/Button";
import IconButton from "@/components/ui/IconButton";
import Icon from "@/components/icons/Icon";
import { loginWithIndex, loginWithStaffEmail } from "@/lib/services/auth";
import { INDEX_NO_REGEX } from "@/lib/contracts/auth";

function getSafeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return null;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
      return "Invalid index number / email or password.";
    case "auth/too-many-requests":
      return "Too many failed attempts. Please wait a few minutes and try again.";
    case "auth/user-disabled":
      return "This account has been disabled. Please contact the Department of Physical Education.";
    case "auth/network-request-failed":
      return "Network error. Please check your connection and try again.";
    default:
      return "Unable to log in right now. Please try again.";
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [unverifiedIndex, setUnverifiedIndex] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState("");
  const [nextPath, setNextPath] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("verified") === "1") {
        setStatusBanner("Email verified! You can now log in.");
      } else if (params.get("reset") === "1") {
        setStatusBanner("Password reset successfully! Please log in with your new password.");
      }
      if (params.get("unverified") === "1") {
        const paramIndex = params.get("indexNo");
        setUnverifiedIndex(paramIndex ? paramIndex.toUpperCase() : "");
      }
      setNextPath(getSafeNextPath(params.get("next")));
    }
  }, []);

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = identifier.trim();
    if (!trimmed || !password) {
      setErrorMsg("Please enter your index number (or staff email) and password.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    setStatusBanner("");
    setUnverifiedIndex(null);

    try {
      if (trimmed.includes("@")) {
        const result = await loginWithStaffEmail(trimmed, password);
        if (!result.ok) {
          setErrorMsg("This account does not have administrator access.");
          return;
        }
        router.push("/admin");
        return;
      }

      const normalized = trimmed.toUpperCase();
      if (!INDEX_NO_REGEX.test(normalized)) {
        setErrorMsg("Enter a valid index number (e.g. 22CIS0275) or staff email address.");
        return;
      }

      const result = await loginWithIndex(normalized, password);
      if (!result.ok) {
        setUnverifiedIndex(normalized);
        return;
      }

      router.push(nextPath ?? "/profile");
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendAndVerify = async () => {
    const targetIndex = (unverifiedIndex || identifier.trim().toUpperCase()).trim();
    if (!INDEX_NO_REGEX.test(targetIndex)) {
      router.push("/verify");
      return;
    }

    setResending(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          indexNo: targetIndex,
          purpose: "email_verification",
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        data?: { maskedEmail?: string };
      } | null;
      const emailParam = json?.data?.maskedEmail
        ? `&email=${encodeURIComponent(json.data.maskedEmail)}`
        : "";
      router.push(`/verify?indexNo=${encodeURIComponent(targetIndex)}${emailParam}`);
    } catch {
      router.push(`/verify?indexNo=${encodeURIComponent(targetIndex)}`);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="w-full">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
          Portal access
        </span>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-slate-100">
          Welcome Back
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Log in with your university index number or staff email
        </p>
      </div>

      {statusBanner && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          {statusBanner}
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

      {unverifiedIndex !== null && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          <span>Your email isn&apos;t verified yet.</span>
          <button
            className="ml-2 shrink-0 cursor-pointer underline hover:text-amber-950 disabled:opacity-50 dark:hover:text-white"
            disabled={resending}
            onClick={() => void handleResendAndVerify()}
            type="button"
          >
            {resending ? "Sending..." : "Resend Code"}
          </button>
        </div>
      )}

      <form className="flex flex-col gap-4" onSubmit={handleLogin}>
        <FloatingField
          autoCapitalize="characters"
          autoComplete="username"
          autoCorrect="off"
          enterKeyHint="next"
          id="loginIndex"
          label="Index Number or Staff Email"
          onChange={(event) => {
            const raw = event.target.value;
            setIdentifier(raw.includes("@") ? raw : raw.toUpperCase());
            setErrorMsg("");
          }}
          placeholder="22CIS0275 or admin@sab.ac.lk"
          required
          spellCheck={false}
          type="text"
          value={identifier}
        />

        <FloatingField
          action={
            <IconButton
              label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              <Icon name={showPassword ? "eye-off" : "eye"} size={17} />
            </IconButton>
          }
          autoComplete="current-password"
          enterKeyHint="go"
          id="loginPassword"
          label="Password"
          onChange={(event) => {
            setPassword(event.target.value);
            setErrorMsg("");
          }}
          required
          type={showPassword ? "text" : "password"}
          value={password}
        />

        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="rounded border-slate-300 text-primary-700 focus:ring-primary-700"
            />
            <span>Remember me</span>
          </label>
          <Link
            href="/forgot-password"
            className="font-semibold text-primary-700 hover:underline dark:text-primary-400"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          variant="primary"
          type="submit"
          disabled={submitting}
          className="mt-2 w-full justify-center"
        >
          {submitting ? "Logging in..." : "Log In"}
        </Button>
      </form>

      <div className="relative my-6 flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200 dark:border-slate-800" />
        </div>
        <span className="relative bg-white px-3 text-xs text-slate-500 dark:text-slate-400 dark:bg-slate-900">
          New here?
        </span>
      </div>

      <Link href="/register" className="block w-full">
        <Button variant="ghost" className="w-full justify-center">
          Create an Account
        </Button>
      </Link>
    </div>
  );
}

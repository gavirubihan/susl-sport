"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import FloatingField from "@/components/ui/FloatingField";
import Button from "@/components/ui/Button";
import Icon from "@/components/icons/Icon";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (email.trim().length > 3) {
      setSent(true);
    }
  };

  if (sent) {
    return (
      <div className="w-full text-center">
        <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
          <Icon name="check" size={28} />
        </span>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Reset Link Sent
        </h1>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          If an account exists for <strong className="text-slate-700 dark:text-slate-200">{email}</strong>, we have sent password reset instructions to your inbox.
        </p>
        <Link href="/login" className="mt-6 inline-block">
          <Button variant="primary">
            Return to Login
          </Button>
        </Link>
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
          Enter your university email address to receive password reset instructions.
        </p>
      </div>

      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        <FloatingField
          autoComplete="email"
          id="recoveryEmail"
          label="University Email"
          onChange={(e) => setEmail(e.target.value)}
          placeholder="22cis0275@ms.sab.ac.lk"
          required
          type="email"
          value={email}
        />

        <Button variant="primary" type="submit" className="mt-2 w-full justify-center">
          Send Reset Instructions
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
        Remember your password?{" "}
        <Link href="/login" className="font-semibold text-primary-700 hover:underline dark:text-primary-400">
          Back to login
        </Link>
      </p>
    </div>
  );
}

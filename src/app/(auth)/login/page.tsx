"use client";

import { useState, useEffect, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import FloatingField from "@/components/ui/FloatingField";
import Button from "@/components/ui/Button";
import Icon from "@/components/icons/Icon";

export default function LoginPage() {
  const router = useRouter();
  const [index, setIndex] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(false);
  const [unverified, setUnverified] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      setUnverified(params.get("unverified") === "1");
    }
  }, []);

  const handleLogin = (event: FormEvent) => {
    event.preventDefault();
    if (index === "22CIS0275" && password.length >= 4) {
      router.push("/profile");
    } else {
      setError(true);
    }
  };

  return (
    <div className="w-full">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
          Student access
        </span>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-slate-100">
          Welcome Back
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Log in with your university index number
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-700 border border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900">
          Invalid index number or password (demo: 22CIS0275 / pass: 1234)
        </div>
      )}

      {unverified && (
        <div className="mb-4 flex items-center justify-between rounded-lg bg-amber-50 p-3 text-xs font-semibold text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900">
          <span>Your email isn't verified yet —</span>
          <button
            className="underline hover:text-amber-950 dark:hover:text-white cursor-pointer ml-2"
            onClick={() => {
              setUnverified(false);
              router.push("/verify");
            }}
            type="button"
          >
            Resend OTP
          </button>
        </div>
      )}

      <form className="flex flex-col gap-4" onSubmit={handleLogin}>
        <FloatingField
          autoComplete="username"
          id="loginIndex"
          label="Index Number"
          onChange={(event) => {
            setIndex(event.target.value.toUpperCase());
            setError(false);
          }}
          placeholder="22CIS0275"
          type="text"
          value={index}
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
          autoComplete="current-password"
          id="loginPassword"
          label="Password"
          onChange={(event) => {
            setPassword(event.target.value);
            setError(false);
          }}
          type={showPassword ? "text" : "password"}
          value={password}
        />

        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className="rounded border-slate-300 text-primary-700 focus:ring-primary-700"
            />
            <span>Remember me</span>
          </label>
          <Link href="/forgot-password" className="font-semibold text-primary-700 hover:underline dark:text-primary-400">
            Forgot password?
          </Link>
        </div>

        <Button variant="primary" type="submit" className="mt-2 w-full justify-center">
          Log In
        </Button>
      </form>

      <div className="relative my-6 flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-slate-200 dark:border-slate-800" />
        </div>
        <span className="relative bg-white px-3 text-xs text-slate-400 dark:bg-slate-900">
          New here?
        </span>
      </div>

      <Link href="/register" className="w-full block">
        <Button variant="ghost" className="w-full justify-center">
          Create an Account
        </Button>
      </Link>
    </div>
  );
}

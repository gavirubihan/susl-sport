import type { Metadata } from "next";
import Link from "next/link";
import AuthBrandPanel from "@/components/layout/AuthBrandPanel";
import Brand from "@/components/layout/Brand";
import Icon from "@/components/icons/Icon";
import SkipLink from "@/components/ui/SkipLink";

export const metadata: Metadata = {
  title: "Account",
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh bg-white transition-colors dark:bg-slate-950">
      <SkipLink />
      <AuthBrandPanel />

      <main
        id="main"
        tabIndex={-1}
        className="flex min-h-dvh w-full flex-1 flex-col items-center justify-center p-5 focus:outline-none sm:p-10 lg:w-1/2"
      >
        <div className="w-full max-w-lg">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div className="lg:hidden">
              <Brand />
            </div>
            <Link
              href="/"
              className="ml-auto inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <Icon name="arrow" size={14} className="rotate-180" />
              <span>Back to Portal</span>
            </Link>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

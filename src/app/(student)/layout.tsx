import type { Metadata } from "next";
import SkipLink from "@/components/ui/SkipLink";

export const metadata: Metadata = {
  title: "My Profile",
  robots: {
    index: false,
    follow: false,
  },
};

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-slate-50/60 transition-colors dark:bg-slate-900">
      <SkipLink />
      {children}
    </div>
  );
}

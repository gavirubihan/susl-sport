import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";

export const metadata: Metadata = {
  title: "Sabaragamuwa University Sports Management System",
  description:
    "Official sports portal, team registrations, schedules, and management system for Sabaragamuwa University of Sri Lanka.",
  keywords: ["university sports", "sabaragamuwa", "athletics", "football", "badminton", "cricket"],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-white text-slate-900 antialiased transition-colors dark:bg-slate-950 dark:text-slate-100">
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}

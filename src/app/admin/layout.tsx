import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    template: "%s · Admin · SUSL Sports",
    default: "Administration",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

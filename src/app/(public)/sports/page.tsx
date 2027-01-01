import type { Metadata } from "next";
import BrowseSportsClient from "./BrowseSportsClient";

export const metadata: Metadata = {
  title: "Browse Sports",
  description:
    "Explore every university sport, team, and club at Sabaragamuwa University of Sri Lanka.",
};

export default function BrowseSportsPage() {
  return <BrowseSportsClient />;
}

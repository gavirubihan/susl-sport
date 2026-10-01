"use client";

import { useState } from "react";
import type { SystemRegistration } from "@/types/registration";

const initialRegistrations: SystemRegistration[] = [
  { id: 1, indexNumber: "22CIS0275", name: "Kasun Perera", email: "22cis0275@ms.sab.ac.lk", mobile: "+94 77 123 4567", sport: "Football", registeredDate: "2025-05-18", status: "Active" },
  { id: 2, indexNumber: "23CIS0142", name: "Nethmi Silva", email: "23cis0142@ms.sab.ac.lk", mobile: "+94 71 450 8821", sport: "Basketball", registeredDate: "2025-05-18", status: "Active" },
  { id: 3, indexNumber: "22MGT0089", name: "Ravindu Jayasena", email: "22mgt0089@ms.sab.ac.lk", mobile: "+94 76 882 1034", sport: "Cricket", registeredDate: "2025-05-17", status: "Active" },
  { id: 4, indexNumber: "24COM0211", name: "Sajini Fernando", email: "24com0211@ms.sab.ac.lk", mobile: "+94 75 610 2298", sport: "Badminton", registeredDate: "2025-05-16", status: "Cancelled" },
  { id: 5, indexNumber: "22CIS0194", name: "Dulaj Perera", email: "22cis0194@ms.sab.ac.lk", mobile: "+94 70 348 7652", sport: "Football", registeredDate: "2025-05-15", status: "Active" },
  { id: 6, indexNumber: "23FAS0067", name: "Anuki Bandara", email: "23fas0067@ms.sab.ac.lk", mobile: "+94 77 920 1143", sport: "Athletics", registeredDate: "2025-05-14", status: "Active" },
  { id: 7, indexNumber: "23MGT0178", name: "Chamod Wickrama", email: "23mgt0178@ms.sab.ac.lk", mobile: "+94 72 330 9451", sport: "Swimming", registeredDate: "2025-05-12", status: "Cancelled" },
  { id: 8, indexNumber: "24CIS0048", name: "Imasha Gunawardena", email: "24cis0048@ms.sab.ac.lk", mobile: "+94 78 441 6207", sport: "Basketball", registeredDate: "2025-05-11", status: "Active" },
];

export function useRegistrations(initialSport?: string) {
  const [registrations, setRegistrations] = useState<SystemRegistration[]>(initialRegistrations);
  const [loading, setLoading] = useState(false);

  const filterBySport = (sportName: string) => {
    if (!sportName || sportName === "All Sports") return registrations;
    return registrations.filter((r) => r.sport.toLowerCase() === sportName.toLowerCase());
  };

  const cancelRegistration = (id: number) => {
    setRegistrations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: "Cancelled" } : r))
    );
  };

  return {
    registrations,
    filteredRegistrations: initialSport ? filterBySport(initialSport) : registrations,
    loading,
    cancelRegistration,
  };
}

export default useRegistrations;

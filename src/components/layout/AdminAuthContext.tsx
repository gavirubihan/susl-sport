"use client";

import { createContext, useContext, type ReactNode } from "react";

const AdminAuthReadyContext = createContext<boolean>(true);

export function AdminAuthReadyProvider({
  ready,
  children,
}: {
  ready: boolean;
  children: ReactNode;
}) {
  return (
    <AdminAuthReadyContext.Provider value={ready}>
      {children}
    </AdminAuthReadyContext.Provider>
  );
}

export function useAdminReady(): boolean {
  return useContext(AdminAuthReadyContext);
}

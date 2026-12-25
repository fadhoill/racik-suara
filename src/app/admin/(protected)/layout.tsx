import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdminSession } from "@/lib/admin-auth";

export const instant = false;

export const metadata: Metadata = {
  title: "Dashboard Admin — Racik Bunyi",
  description: "Kelola pustaka audio dan preset suasana Racik Bunyi.",
  robots: { index: false, follow: false },
};

export default async function AdminProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireAdminSession();
  const username =
    session.user.displayUsername ??
    session.user.username ??
    session.user.name ??
    "admin";

  return <AdminShell username={username}>{children}</AdminShell>;
}

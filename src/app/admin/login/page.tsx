import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { getAdminSession } from "@/lib/admin-auth";

export const instant = false;

export const metadata: Metadata = {
  title: "Masuk Admin — Racik Bunyi",
  description: "Halaman masuk untuk admin Racik Bunyi.",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session) redirect("/admin");

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16 sm:px-6">
      <div className="rounded-3xl border border-border bg-surface p-6 shadow-[0_18px_40px_-28px_rgba(23,42,36,0.45)] sm:p-8">
        <div className="mb-6 space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-secondary">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Area Admin</span>
          </div>
          <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
            Masuk Dashboard Admin
          </h1>
          <p className="text-sm leading-relaxed text-muted-ink">
            Kelola pustaka suara dan preset suasana Racik Bunyi. Fitur publik
            tetap bisa diakses tanpa akun.
          </p>
        </div>

        <AdminLoginForm />
      </div>

      <Link
        href="/"
        className="mt-5 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-muted-ink transition-colors hover:text-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Kembali ke Racik Bunyi</span>
      </Link>
    </main>
  );
}

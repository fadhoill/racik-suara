import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, type AuthSession } from "@/lib/auth";

function isAdminUsername(username: string | null | undefined): boolean {
  const adminUsername = process.env.ADMIN_USERNAME?.toLowerCase();
  if (!adminUsername) return true;
  return (username ?? "").toLowerCase() === adminUsername;
}

/** Baca sesi admin dari header request (dipakai Server Component & Route Handler). */
export async function getAdminSessionFromHeaders(
  requestHeaders: Headers,
): Promise<AuthSession | null> {
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return null;
  if (!isAdminUsername(session.user.username)) return null;
  return session;
}

export async function getAdminSession(): Promise<AuthSession | null> {
  return getAdminSessionFromHeaders(await headers());
}

/** Guard untuk halaman/aksi admin. Redirect ke halaman login bila belum auth. */
export async function requireAdminSession(): Promise<AuthSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");
  return session;
}

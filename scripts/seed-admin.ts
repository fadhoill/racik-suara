import "dotenv/config";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { auth } from "../src/lib/auth";
import { db } from "../src/db";
import { account, user } from "../src/db/schema";

/**
 * Membuat/memperbarui akun admin Better Auth berdasarkan env:
 *   ADMIN_USERNAME, ADMIN_PASSWORD
 *
 * Sign-up publik dimatikan di src/lib/auth.ts, jadi akun admin hanya
 * dibuat lewat script ini: `npm run db:seed-admin`.
 */
async function main() {
  const usernameRaw = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!usernameRaw || usernameRaw.length < 3) {
    throw new Error("ADMIN_USERNAME harus diisi (minimal 3 karakter).");
  }
  if (!password || password.length < 8) {
    throw new Error("ADMIN_PASSWORD harus diisi (minimal 8 karakter).");
  }

  const username = usernameRaw.toLowerCase();
  const email = `${username}@admin.local`;

  const ctx = await auth.$context;
  const passwordHash = await ctx.password.hash(password);

  const [existingByUsername] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.username, username));

  const [existingByEmail] = existingByUsername
    ? []
    : await db.select({ id: user.id }).from(user).where(eq(user.email, email));

  const existing = existingByUsername ?? existingByEmail;

  if (existing) {
    await db
      .update(user)
      .set({
        name: "Admin",
        username,
        displayUsername: usernameRaw,
        email,
        emailVerified: true,
        updatedAt: new Date(),
      })
      .where(eq(user.id, existing.id));

    const [credentialAccount] = await db
      .select({ id: account.id })
      .from(account)
      .where(
        and(
          eq(account.userId, existing.id),
          eq(account.providerId, "credential"),
        ),
      );

    if (credentialAccount) {
      await db
        .update(account)
        .set({ accountId: existing.id, password: passwordHash, updatedAt: new Date() })
        .where(eq(account.id, credentialAccount.id));
    } else {
      await db.insert(account).values({
        id: randomUUID(),
        userId: existing.id,
        accountId: existing.id,
        providerId: "credential",
        password: passwordHash,
      });
    }

    console.log(`Admin "${username}" diperbarui.`);
    return;
  }

  const userId = randomUUID();
  await db.insert(user).values({
    id: userId,
    name: "Admin",
    email,
    emailVerified: true,
    username,
    displayUsername: usernameRaw,
  });
  await db.insert(account).values({
    id: randomUUID(),
    userId,
    accountId: userId,
    providerId: "credential",
    password: passwordHash,
  });

  console.log(`Admin "${username}" dibuat.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed admin gagal:", err);
    process.exit(1);
  });

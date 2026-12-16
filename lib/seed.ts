import type { DbApi } from "./db";
import { hashPassword } from "./security";

export async function seedDatabase(api: DbApi): Promise<void> {
  const now = new Date().toISOString();
  await api.run(
    `INSERT INTO users (name, email, password_hash, role, state, bio, status, created_at, approved_at)
     VALUES (?, ?, ?, 'ADMIN', ?, ?, 'ATIVO', ?, ?)`,
    "Nikolas",
    "admin@brookzil.gov",
    hashPassword("Admin@2026"),
    null,
    "Administrador do Parlamento Brookzil.",
    now,
    now,
  );
  await api.run("INSERT INTO meta (key, value) VALUES ('seeded', '1')");
}

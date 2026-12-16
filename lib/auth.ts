import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { get, run } from "./db";
import { SESSION_DAYS, type Role, type UserStatus } from "./constants";
import { newSessionToken } from "./security";
import { withMessage } from "./notify";

const COOKIE_NAME = "parlamento_session";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  state: string | null;
  bio: string;
  photoUrl: string | null;
  partyId: number | null;
  partySigla: string | null;
  partyName: string | null;
  partySlug: string | null;
  partyColor: string | null;
  partyLeaderId: number | null;
};

type SessionRow = {
  id: number;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  state: string | null;
  bio: string;
  photo_url: string | null;
  party_id: number | null;
  party_sigla: string | null;
  party_name: string | null;
  party_slug: string | null;
  party_color: string | null;
  party_leader_id: number | null;
};

function mapSessionUser(row: SessionRow): SessionUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    status: row.status,
    state: row.state,
    bio: row.bio,
    photoUrl: row.photo_url,
    partyId: row.party_id,
    partySigla: row.party_sigla,
    partyName: row.party_name,
    partySlug: row.party_slug,
    partyColor: row.party_color,
    partyLeaderId: row.party_leader_id,
  };
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const nowIso = new Date().toISOString();
  const row = await get<SessionRow>(
    `SELECT u.id, u.name, u.email, u.role, u.status, u.state, u.bio, u.photo_url, u.party_id,
            p.sigla AS party_sigla, p.name AS party_name, p.slug AS party_slug,
            p.color AS party_color, p.leader_id AS party_leader_id
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     LEFT JOIN parties p ON p.id = u.party_id
     WHERE s.token = ? AND s.expires_at > ?`,
    token,
    nowIso,
  );
  if (!row || row.status !== "ATIVO") return null;
  return mapSessionUser(row);
}

export async function createSession(userId: number): Promise<void> {
  const token = newSessionToken();
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await run(
    "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
    token,
    userId,
    now.toISOString(),
    expires.toISOString(),
  );
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (token) {
    await run("DELETE FROM sessions WHERE token = ?", token);
  }
  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function requireUser(nextPath = "/painel"): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(withMessage(`/login?next=${encodeURIComponent(nextPath)}`, "erro", "Faça login para continuar."));
  }
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser("/admin");
  if (user.role !== "ADMIN") {
    redirect(withMessage("/painel", "erro", "Acesso restrito ao administrador do Parlamento."));
  }
  return user;
}

export async function requireParliamentarian(nextPath = "/painel"): Promise<SessionUser> {
  const user = await requireUser(nextPath);
  if (user.role === "ADMIN") {
    redirect(withMessage("/painel", "erro", "Administradores não podem apresentar proposições nem votar."));
  }
  return user;
}

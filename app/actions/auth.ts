"use server";

import { redirect } from "next/navigation";
import { get, run } from "@/lib/db";
import { createSession, destroySession, requireUser } from "@/lib/auth";
import {
  MIN_PASSWORD_LENGTH,
  PARLIAMENTARY_ROLES,
  UFS,
  type ParliamentaryRole,
  type UserStatus,
} from "@/lib/constants";
import { formPassword, formText } from "@/lib/forms";
import { isValidEmail, normalizeEmail, parsePositiveInt, safeRedirectPath } from "@/lib/format";
import { hashPassword, verifyPassword } from "@/lib/security";

function failLogin(message: string, email: string, next: string): never {
  const params = new URLSearchParams({ erro: message });
  if (email) params.set("email", email);
  if (next) params.set("next", next);
  redirect(`/login?${params.toString()}`);
}

export async function login(formData: FormData): Promise<void> {
  const email = normalizeEmail(formText(formData, "email"));
  const password = formPassword(formData, "password");
  const nextRaw = safeRedirectPath(formData.get("next"), "/painel");
  const next =
    nextRaw === "/login" || nextRaw.startsWith("/login?") || nextRaw.startsWith("/registro")
      ? "/painel"
      : nextRaw;

  if (!email || !password) {
    failLogin("Informe seu e-mail e sua senha.", email, "");
  }

  const user = await get<{ id: number; password_hash: string; status: UserStatus }>(
    "SELECT id, password_hash, status FROM users WHERE email = ?",
    email,
  );

  if (!user || !verifyPassword(password, user.password_hash)) {
    failLogin("E-mail ou senha inválidos.", email, next === "/painel" ? "" : next);
  }

  if (user.status === "PENDENTE") {
    failLogin(
      "Sua conta ainda está aguardando aprovação do administrador. Tente novamente depois.",
      email,
      "",
    );
  }
  if (user.status === "REJEITADO") {
    failLogin("Sua solicitação de conta foi rejeitada pelo administrador.", email, "");
  }

  await createSession(user.id);
  redirect(next);
}

type RegistrationRole = ParliamentaryRole;

function isParliamentaryRole(value: string): value is RegistrationRole {
  return (PARLIAMENTARY_ROLES as readonly string[]).includes(value);
}

export async function register(formData: FormData): Promise<void> {
  const name = formText(formData, "name");
  const email = normalizeEmail(formText(formData, "email"));
  const password = formPassword(formData, "password");
  const confirm = formPassword(formData, "confirm");
  const role = formText(formData, "role");
  const partyIdRaw = formText(formData, "partyId");
  const state = formText(formData, "state").toUpperCase();
  const bio = formText(formData, "bio");

  const fail = (message: string): never => {
    const params = new URLSearchParams({ erro: message });
    if (name) params.set("nome", name);
    if (email) params.set("email", email);
    if (role) params.set("cargo", role);
    if (partyIdRaw) params.set("partido", partyIdRaw);
    if (state) params.set("uf", state);
    redirect(`/registro?${params.toString()}`);
  };

  if (name.length < 3 || name.length > 100) fail("Informe seu nome completo (de 3 a 100 caracteres).");
  if (!isValidEmail(email)) fail("Informe um e-mail válido.");
  if (password.length < MIN_PASSWORD_LENGTH) {
    fail(`A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  if (password !== confirm) fail("As senhas não coincidem.");
  if (!isParliamentaryRole(role)) fail("Selecione um cargo parlamentar válido.");
  if (!(UFS as readonly string[]).includes(state)) fail("Selecione uma unidade federativa (UF) válida.");
  if (bio.length > 600) fail("A biografia deve ter no máximo 600 caracteres.");

  let partyId: number | null = null;
  if (partyIdRaw) {
    const parsed = parsePositiveInt(partyIdRaw);
    const party = parsed ? await get<{ id: number }>("SELECT id FROM parties WHERE id = ?", parsed) : undefined;
    if (!party) fail("O partido selecionado não existe.");
    partyId = party!.id;
  }

  const existing = await get<{ id: number }>("SELECT id FROM users WHERE email = ?", email);
  if (existing) fail("Já existe uma conta cadastrada com este e-mail.");

  const nowIso = new Date().toISOString();
  await run(
    `INSERT INTO users (name, email, password_hash, role, party_id, requested_party_id, state, bio, status, created_at)
     VALUES (?, ?, ?, ?, NULL, ?, ?, ?, 'PENDENTE', ?)`,
    name,
    email,
    hashPassword(password),
    role,
    partyId,
    state,
    bio,
    nowIso,
  );

  const params = new URLSearchParams({
    sucesso: "Conta criada! Aguarde a aprovação do administrador para entrar.",
    email,
  });
  redirect(`/login?${params.toString()}`);
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/?sucesso=Voc%C3%AA%20saiu%20da%20sua%20conta.");
}

export async function changePassword(formData: FormData): Promise<void> {
  const user = await requireUser("/painel");
  const currentPassword = formPassword(formData, "currentPassword");
  const newPassword = formPassword(formData, "newPassword");
  const confirm = formPassword(formData, "confirmPassword");

  const fail = (message: string): never => {
    redirect(`/painel?erro=${encodeURIComponent(message)}#senha`);
  };

  if (!currentPassword || !newPassword) fail("Preencha a senha atual e a nova senha.");
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    fail(`A nova senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  if (newPassword !== confirm) fail("A confirmação da nova senha não coincide.");
  if (newPassword === currentPassword) fail("A nova senha deve ser diferente da senha atual.");

  const row = await get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", user.id);
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    fail("A senha atual está incorreta.");
  }

  await run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(newPassword), user.id);
  redirect("/painel?sucesso=Senha%20alterada%20com%20sucesso.#senha");
}

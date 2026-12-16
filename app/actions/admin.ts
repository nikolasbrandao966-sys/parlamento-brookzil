"use server";

import { get, run, transaction } from "@/lib/db";
import { getUserById } from "@/lib/data";
import { requireAdmin } from "@/lib/auth";
import { formText } from "@/lib/forms";
import { isHexColor, parsePositiveInt, slugifySigla } from "@/lib/format";
import { redirectWithError, redirectWithSuccess } from "@/lib/notify";

export async function approveUser(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = parsePositiveInt(formText(formData, "userId"));
  const target = userId ? await getUserById(userId) : undefined;
  if (!target) redirectWithError("/admin", "Conta não encontrada.");
  if (target!.status !== "PENDENTE") redirectWithError("/admin", "Esta conta não está mais pendente.");

  const nowIso = new Date().toISOString();
  await run(
    `UPDATE users
     SET status = 'ATIVO', approved_at = ?, approved_by = ?, party_id = COALESCE(party_id, requested_party_id)
     WHERE id = ? AND status = 'PENDENTE'`,
    nowIso,
    admin.id,
    target!.id,
  );

  redirectWithSuccess("/admin", `Conta de ${target!.name} aprovada. A pessoa já pode fazer login.`);
}

export async function rejectUser(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = parsePositiveInt(formText(formData, "userId"));
  const target = userId ? await getUserById(userId) : undefined;
  if (!target) redirectWithError("/admin", "Conta não encontrada.");
  if (target!.status !== "PENDENTE") redirectWithError("/admin", "Esta conta não está mais pendente.");

  await run(
    "UPDATE users SET status = 'REJEITADO', approved_by = ? WHERE id = ? AND status = 'PENDENTE'",
    admin.id,
    target!.id,
  );
  redirectWithSuccess("/admin", `Solicitação de ${target!.name} rejeitada.`);
}

type PartyFields = {
  sigla: string;
  name: string;
  number: number;
  color: string;
  ideology: string;
  description: string;
  leaderId: number | null;
};

async function readPartyFields(formData: FormData): Promise<{ ok: true; data: PartyFields } | { ok: false; error: string }> {
  const sigla = formText(formData, "sigla").toUpperCase().replace(/\s+/g, "");
  const name = formText(formData, "name");
  const numberRaw = formText(formData, "number");
  const color = formText(formData, "color").toLowerCase();
  const ideology = formText(formData, "ideology");
  const description = formText(formData, "description");
  const leaderRaw = formText(formData, "leaderId");

  if (!/^[A-Z0-9]{2,10}$/.test(sigla)) {
    return { ok: false, error: "A sigla deve ter de 2 a 10 letras ou números, sem espaços." };
  }
  if (name.length < 3 || name.length > 80) {
    return { ok: false, error: "O nome do partido deve ter de 3 a 80 caracteres." };
  }
  const number = parsePositiveInt(numberRaw);
  if (!number || number > 99) {
    return { ok: false, error: "O número do partido deve ser um inteiro entre 1 e 99." };
  }
  if (!isHexColor(color)) {
    return { ok: false, error: "Informe uma cor válida no formato hexadecimal (ex.: #1f6b4a)." };
  }
  if (ideology.length < 2 || ideology.length > 90) {
    return { ok: false, error: "A ideologia deve ter de 2 a 90 caracteres." };
  }
  if (description.length < 10 || description.length > 900) {
    return { ok: false, error: "A descrição deve ter de 10 a 900 caracteres." };
  }

  let leaderId: number | null = null;
  if (leaderRaw) {
    const parsed = parsePositiveInt(leaderRaw);
    if (!parsed) return { ok: false, error: "Líder inválido." };
    const leader = await getUserById(parsed);
    if (!leader || leader.role === "ADMIN" || leader.status !== "ATIVO") {
      return { ok: false, error: "O líder deve ser um parlamentar com conta ativa." };
    }
    leaderId = parsed;
  }

  return { ok: true, data: { sigla, name, number, color, ideology, description, leaderId } };
}

const MAX_PHOTO_DATA_LENGTH = 450_000;
const PHOTO_DATA_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

function resolvePartyPhoto(formData: FormData): string | null | undefined {
  const intent = formText(formData, "intent");
  if (intent === "REMOVER") return null;
  const photoData = formText(formData, "photoData");
  if (photoData) {
    if (photoData.length > MAX_PHOTO_DATA_LENGTH) {
      redirectWithError("/admin/partidos", "A imagem ficou muito grande. Escolha uma foto menor.");
    }
    if (!PHOTO_DATA_PATTERN.test(photoData)) {
      redirectWithError("/admin/partidos", "Formato de imagem inválido. Use JPG, PNG ou WebP.");
    }
    return photoData;
  }
  const photoUrl = formText(formData, "photoUrl");
  if (photoUrl) {
    if (!/^https?:\/\//i.test(photoUrl)) {
      redirectWithError("/admin/partidos", "Informe um link válido começando com http:// ou https://.");
    }
    return photoUrl;
  }
  return undefined;
}

export async function createParty(formData: FormData): Promise<void> {
  await requireAdmin();
  const parsed = await readPartyFields(formData);
  if (!parsed.ok) redirectWithError("/admin/partidos", parsed.error);
  const data = parsed.data;
  const photo = resolvePartyPhoto(formData);

  const duplicateSigla = await get<{ id: number }>("SELECT id FROM parties WHERE sigla = ?", data.sigla);
  if (duplicateSigla) redirectWithError("/admin/partidos", `Já existe um partido com a sigla ${data.sigla}.`);
  const duplicateNumber = await get<{ id: number }>("SELECT id FROM parties WHERE number = ?", data.number);
  if (duplicateNumber) redirectWithError("/admin/partidos", `O número ${data.number} já pertence a outro partido.`);

  const baseSlug = slugifySigla(data.sigla);
  let slug = baseSlug;
  let suffix = 1;
  while (await get<{ id: number }>("SELECT id FROM parties WHERE slug = ?", slug)) {
    suffix += 1;
    slug = `${baseSlug}-${suffix}`;
  }

  const nowIso = new Date().toISOString();
  const partyId = await transaction(async () => {
    const row = await get<{ id: number }>(
      "INSERT INTO parties (slug, sigla, name, number, color, ideology, description, photo_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
      slug,
      data.sigla,
      data.name,
      data.number,
      data.color,
      data.ideology,
      data.description,
      photo ?? null,
      nowIso,
    );
    const id = Number(row?.id ?? 0);
    if (data.leaderId) {
      // A leader is automatically affiliated with the party they lead.
      await run("UPDATE parties SET leader_id = NULL WHERE leader_id = ? AND id <> ?", data.leaderId, id);
      await run("UPDATE parties SET vice_leader_id = NULL WHERE vice_leader_id = ? AND id <> ?", data.leaderId, id);
      await run("UPDATE users SET party_id = ? WHERE id = ?", id, data.leaderId);
      await run("UPDATE parties SET leader_id = ? WHERE id = ?", data.leaderId, id);
    }
    return id;
  });

  if (partyId <= 0) redirectWithError("/admin/partidos", "Não foi possível criar o partido.");
  redirectWithSuccess("/admin/partidos", `Partido ${data.name} (${data.sigla}) criado com sucesso.`);
}

export async function updateParty(formData: FormData): Promise<void> {
  await requireAdmin();
  const partyId = parsePositiveInt(formText(formData, "partyId"));
  if (!partyId) redirectWithError("/admin/partidos", "Partido inválido.");
  const existing = await get<{ id: number; slug: string }>("SELECT id, slug FROM parties WHERE id = ?", partyId!);
  if (!existing) redirectWithError("/admin/partidos", "Partido não encontrado.");

  const parsed = await readPartyFields(formData);
  if (!parsed.ok) redirectWithError("/admin/partidos", parsed.error);
  const data = parsed.data;
  const photo = resolvePartyPhoto(formData);

  const duplicateSigla = await get<{ id: number }>(
    "SELECT id FROM parties WHERE sigla = ? AND id <> ?",
    data.sigla,
    existing!.id,
  );
  if (duplicateSigla) redirectWithError("/admin/partidos", `Já existe um partido com a sigla ${data.sigla}.`);
  const duplicateNumber = await get<{ id: number }>(
    "SELECT id FROM parties WHERE number = ? AND id <> ?",
    data.number,
    existing!.id,
  );
  if (duplicateNumber) redirectWithError("/admin/partidos", `O número ${data.number} já pertence a outro partido.`);

  await transaction(async () => {
    if (photo === undefined) {
      await run(
        "UPDATE parties SET sigla = ?, name = ?, number = ?, color = ?, ideology = ?, description = ? WHERE id = ?",
        data.sigla,
        data.name,
        data.number,
        data.color,
        data.ideology,
        data.description,
        existing!.id,
      );
    } else {
      await run(
        "UPDATE parties SET sigla = ?, name = ?, number = ?, color = ?, ideology = ?, description = ?, photo_url = ? WHERE id = ?",
        data.sigla,
        data.name,
        data.number,
        data.color,
        data.ideology,
        data.description,
        photo,
        existing!.id,
      );
    }

    if (!data.leaderId) {
      await run("UPDATE parties SET leader_id = NULL WHERE id = ?", existing!.id);
      return;
    }

    // Changing the leader also moves them to this party and clears any previous leadership role.
    await run("UPDATE parties SET leader_id = NULL WHERE leader_id = ? AND id <> ?", data.leaderId, existing!.id);
    await run("UPDATE parties SET vice_leader_id = NULL WHERE vice_leader_id = ? AND id <> ?", data.leaderId, existing!.id);
    await run("UPDATE users SET party_id = ? WHERE id = ?", existing!.id, data.leaderId);
    await run("UPDATE parties SET vice_leader_id = NULL WHERE id = ? AND vice_leader_id = ?", existing!.id, data.leaderId);
    await run("UPDATE parties SET leader_id = ? WHERE id = ?", data.leaderId, existing!.id);
  });

  redirectWithSuccess("/admin/partidos", `Partido ${data.name} atualizado.`);
}

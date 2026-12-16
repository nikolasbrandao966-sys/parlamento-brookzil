"use server";

import { get, run, transaction } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getPartyById, getPendingRequestForUser, getUserById } from "@/lib/data";
import { formText } from "@/lib/forms";
import { isHexColor, parsePositiveInt, safeRedirectPath } from "@/lib/format";
import { redirectWithError, redirectWithSuccess } from "@/lib/notify";

export async function requestMembership(formData: FormData): Promise<void> {
  const user = await requireUser("/partidos");
  const partyId = parsePositiveInt(formText(formData, "partyId"));
  const message = formText(formData, "message");
  const fallback = "/partidos";
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), fallback);

  const fail = (text: string): never => redirectWithError(redirectTo, text);

  if (user.role === "ADMIN") fail("Contas administrativas não se filiam a partidos.");
  if (!partyId) fail("Partido inválido.");
  const party = await getPartyById(partyId!);
  if (!party) fail("Partido não encontrado.");
  if (user.partyId === party!.id) fail(`Você já é filiado(a) ao ${party!.sigla}.`);
  if (message.length > 400) fail("A mensagem deve ter no máximo 400 caracteres.");

  const pending = await getPendingRequestForUser(user.id);
  if (pending) {
    fail(`Você já tem uma solicitação pendente para o ${pending.target_party_sigla}. Cancele-a antes de pedir filiação a outro partido.`);
  }

  await run(
    "INSERT INTO membership_requests (user_id, party_id, message, status, created_at) VALUES (?, ?, ?, 'PENDENTE', ?)",
    user.id,
    party!.id,
    message,
    new Date().toISOString(),
  );

  redirectWithSuccess(
    `/partidos/${party!.slug}`,
    `Solicitação de filiação ao ${party!.sigla} enviada. Aguarde a decisão do líder do partido.`,
  );
}

export async function cancelMembershipRequest(formData: FormData): Promise<void> {
  const user = await requireUser("/partidos");
  const requestId = parsePositiveInt(formText(formData, "requestId"));
  const fallback = "/painel";
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), fallback);
  if (!requestId) redirectWithError(redirectTo, "Solicitação inválida.");

  const request = await get<{ id: number; user_id: number; status: string }>(
    "SELECT id, user_id, status FROM membership_requests WHERE id = ?",
    requestId!,
  );
  if (!request || request.user_id !== user.id || request.status !== "PENDENTE") {
    redirectWithError(redirectTo, "Solicitação não encontrada ou já decidida.");
  }

  await run(
    "UPDATE membership_requests SET status = 'REJEITADA', decided_at = ?, decided_by = NULL WHERE id = ?",
    new Date().toISOString(),
    request!.id,
  );
  redirectWithSuccess(redirectTo, "Solicitação de filiação cancelada.");
}

export async function decideMembership(formData: FormData): Promise<void> {
  const actor = await requireUser("/painel");
  const requestId = parsePositiveInt(formText(formData, "requestId"));
  const decision = formText(formData, "decision");
  const fallback = "/painel";
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), fallback);

  if (!requestId || (decision !== "APROVAR" && decision !== "REJEITAR")) {
    redirectWithError(redirectTo, "Solicitação inválida.");
  }

  const request = await get<{
    id: number;
    user_id: number;
    party_id: number;
    status: string;
    user_name: string;
    party_slug: string;
    party_sigla: string;
    party_leader_id: number | null;
  }>(
    `SELECT mr.id, mr.user_id, mr.party_id, mr.status, u.name AS user_name,
            p.slug AS party_slug, p.sigla AS party_sigla, p.leader_id AS party_leader_id
     FROM membership_requests mr
     JOIN users u ON u.id = mr.user_id
     JOIN parties p ON p.id = mr.party_id
     WHERE mr.id = ?`,
    requestId!,
  );

  if (!request) redirectWithError(redirectTo, "Solicitação não encontrada.");
  if (request!.status !== "PENDENTE") redirectWithError(redirectTo, "Esta solicitação já foi decidida.");
  if (actor.role !== "ADMIN" && request!.party_leader_id !== actor.id) {
    redirectWithError(redirectTo, "Somente o líder do partido ou o administrador podem decidir esta solicitação.");
  }

  const nowIso = new Date().toISOString();

  if (decision === "REJEITAR") {
    await run(
      "UPDATE membership_requests SET status = 'REJEITADA', decided_at = ?, decided_by = ? WHERE id = ?",
      nowIso,
      actor.id,
      request!.id,
    );
    redirectWithSuccess(redirectTo, `Solicitação de ${request!.user_name} rejeitada.`);
  }

  await transaction(async () => {
    // If the applicant led or vice-led another party, that role is vacated when they switch parties.
    await run("UPDATE parties SET leader_id = NULL WHERE leader_id = ? AND id <> ?", request!.user_id, request!.party_id);
    await run("UPDATE parties SET vice_leader_id = NULL WHERE vice_leader_id = ? AND id <> ?", request!.user_id, request!.party_id);
    await run("UPDATE parties SET vice_leader_id = NULL WHERE id = ? AND vice_leader_id = ?", request!.party_id, request!.user_id);
    await run("UPDATE users SET party_id = ? WHERE id = ?", request!.party_id, request!.user_id);
    await run(
      "UPDATE membership_requests SET status = 'APROVADA', decided_at = ?, decided_by = ? WHERE id = ?",
      nowIso,
      actor.id,
      request!.id,
    );
    await run(
      "UPDATE membership_requests SET status = 'REJEITADA', decided_at = ?, decided_by = ? WHERE user_id = ? AND status = 'PENDENTE' AND id <> ?",
      nowIso,
      actor.id,
      request!.user_id,
      request!.id,
    );
  });

  redirectWithSuccess(redirectTo, `${request!.user_name} agora é filiado(a) ao ${request!.party_sigla}.`);
}

const MAX_PARTY_PHOTO_DATA_LENGTH = 450_000;
const PARTY_PHOTO_DATA_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

function resolvePartyProfilePhoto(formData: FormData, pagePath: string): string | null | undefined {
  const intent = formText(formData, "intent");
  if (intent === "REMOVER") return null;
  const photoData = formText(formData, "photoData");
  if (photoData) {
    if (photoData.length > MAX_PARTY_PHOTO_DATA_LENGTH) {
      redirectWithError(pagePath, "A imagem ficou muito grande. Escolha uma foto menor.");
    }
    if (!PARTY_PHOTO_DATA_PATTERN.test(photoData)) {
      redirectWithError(pagePath, "Formato de imagem inválido. Use JPG, PNG ou WebP.");
    }
    return photoData;
  }
  const photoUrl = formText(formData, "photoUrl");
  if (photoUrl) {
    if (!/^https?:\/\//i.test(photoUrl)) {
      redirectWithError(pagePath, "Informe um link válido começando com http:// ou https://.");
    }
    return photoUrl;
  }
  return undefined;
}

export async function updatePartyProfile(formData: FormData): Promise<void> {
  const user = await requireUser("/partidos");
  const partyId = parsePositiveInt(formText(formData, "partyId"));
  if (!partyId) redirectWithError("/partidos", "Partido inválido.");
  const party = await getPartyById(partyId!);
  if (!party) redirectWithError("/partidos", "Partido não encontrado.");
  const pagePath = `/partidos/${party!.slug}`;

  if (user.role !== "ADMIN" && party!.leader_id !== user.id) {
    redirectWithError(pagePath, "Somente o líder do partido ou o administrador podem editar este perfil.");
  }

  const ideology = formText(formData, "ideology");
  const description = formText(formData, "description");
  const color = formText(formData, "color").toLowerCase();
  const viceRaw = formText(formData, "viceLeaderId");
  const photo = resolvePartyProfilePhoto(formData, pagePath);

  if (ideology.length < 2 || ideology.length > 90) {
    redirectWithError(pagePath, "A ideologia deve ter de 2 a 90 caracteres.");
  }
  if (description.length < 10 || description.length > 900) {
    redirectWithError(pagePath, "A descrição deve ter de 10 a 900 caracteres.");
  }
  if (!isHexColor(color)) {
    redirectWithError(pagePath, "Informe uma cor válida no formato hexadecimal.");
  }

  let viceLeaderId: number | null = null;
  if (viceRaw) {
    const parsed = parsePositiveInt(viceRaw);
    const vice = parsed ? await getUserById(parsed) : undefined;
    if (!vice || vice.role === "ADMIN" || vice.status !== "ATIVO" || vice.party_id !== party!.id) {
      redirectWithError(pagePath, "O vice-líder deve ser um parlamentar ativo filiado a este partido.");
    }
    if (parsed === party!.leader_id) {
      redirectWithError(pagePath, "O líder e o vice-líder não podem ser a mesma pessoa.");
    }
    viceLeaderId = parsed!;
  }

  if (photo === undefined) {
    await run(
      "UPDATE parties SET ideology = ?, description = ?, color = ?, vice_leader_id = ? WHERE id = ?",
      ideology,
      description,
      color,
      viceLeaderId,
      party!.id,
    );
  } else {
    await run(
      "UPDATE parties SET ideology = ?, description = ?, color = ?, vice_leader_id = ?, photo_url = ? WHERE id = ?",
      ideology,
      description,
      color,
      viceLeaderId,
      photo,
      party!.id,
    );
  }

  redirectWithSuccess(pagePath, "Perfil do partido atualizado.");
}

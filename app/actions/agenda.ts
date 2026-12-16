"use server";

import { get, run } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getProposal } from "@/lib/data";
import { formText } from "@/lib/forms";
import { errorMessage, formatDateTime, parseDateTimeLocal, parsePositiveInt, safeRedirectPath } from "@/lib/format";
import { finalizeVoting, isHouseChair } from "@/lib/legislative";
import { redirectWithError, redirectWithSuccess } from "@/lib/notify";

function plenarioFallback(house: string): string {
  return `/plenario?casa=${house}`;
}

export async function scheduleProposal(formData: FormData): Promise<void> {
  const user = await requireUser("/plenario");
  const proposalId = parsePositiveInt(formText(formData, "proposalId"));
  if (!proposalId) redirectWithError("/plenario", "Proposição inválida.");
  const proposal = await getProposal(proposalId!);
  if (!proposal) redirectWithError("/plenario", "Proposição não encontrada.");

  const redirectTo = safeRedirectPath(formData.get("redirectTo"), plenarioFallback(proposal!.current_house));
  if (!(await isHouseChair(user.id, proposal!.current_house))) {
    redirectWithError(
      redirectTo,
      `Somente o Presidente ou o Vice-Presidente da ${plenarioHouseName(proposal!.current_house)} podem incluir itens na pauta.`,
    );
  }
  if (proposal!.status !== "PROTOCOLADO") {
    redirectWithError(redirectTo, "Somente proposições protocoladas e aguardando pauta podem ser incluídas.");
  }

  const pautaAt = parseDateTimeLocal(formText(formData, "pautaAt"));
  if (!pautaAt) redirectWithError(redirectTo, "Informe uma data e hora válidas para a sessão.");

  const orderRow = await get<{ max_order: number | null }>(
    "SELECT MAX(pauta_order) AS max_order FROM proposals WHERE current_house = ? AND status IN ('EM_PAUTA', 'EM_VOTACAO')",
    proposal!.current_house,
  );
  const nextOrder = (orderRow?.max_order ?? 0) + 1;
  const nowIso = new Date().toISOString();

  await run(
    "UPDATE proposals SET status = 'EM_PAUTA', pauta_at = ?, pauta_order = ?, updated_at = ? WHERE id = ? AND status = 'PROTOCOLADO'",
    pautaAt,
    nextOrder,
    nowIso,
    proposal!.id,
  );

  redirectWithSuccess(
    redirectTo,
    `${proposal!.type} ${proposal!.number}/${proposal!.year} incluída na pauta para ${formatDateTime(pautaAt)} (horário de Brasília).`,
  );
}

function plenarioHouseName(house: string): string {
  const names: Record<string, string> = {
    CAMARA: "Câmara dos Deputados",
    SENADO: "Senado Federal",
    ASSEMBLEIA: "Assembleia Legislativa",
  };
  return names[house] ?? "casa";
}

export async function unscheduleProposal(formData: FormData): Promise<void> {
  const user = await requireUser("/plenario");
  const proposalId = parsePositiveInt(formText(formData, "proposalId"));
  if (!proposalId) redirectWithError("/plenario", "Proposição inválida.");
  const proposal = await getProposal(proposalId!);
  if (!proposal) redirectWithError("/plenario", "Proposição não encontrada.");
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), plenarioFallback(proposal!.current_house));

  if (!(await isHouseChair(user.id, proposal!.current_house))) {
    redirectWithError(redirectTo, "Somente o Presidente ou o Vice-Presidente da casa podem retirar itens da pauta.");
  }
  if (proposal!.status !== "EM_PAUTA") {
    redirectWithError(redirectTo, "Somente itens em pauta, ainda sem votação aberta, podem ser retirados.");
  }

  await run(
    "UPDATE proposals SET status = 'PROTOCOLADO', pauta_at = NULL, pauta_order = NULL, updated_at = ? WHERE id = ? AND status = 'EM_PAUTA'",
    new Date().toISOString(),
    proposal!.id,
  );
  redirectWithSuccess(redirectTo, `${proposal!.type} ${proposal!.number}/${proposal!.year} foi retirada da pauta e voltou a aguardar inclusão.`);
}

export async function openVoting(formData: FormData): Promise<void> {
  const user = await requireUser("/plenario");
  const proposalId = parsePositiveInt(formText(formData, "proposalId"));
  if (!proposalId) redirectWithError("/plenario", "Proposição inválida.");
  const proposal = await getProposal(proposalId!);
  if (!proposal) redirectWithError("/plenario", "Proposição não encontrada.");
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), plenarioFallback(proposal!.current_house));

  if (!(await isHouseChair(user.id, proposal!.current_house))) {
    redirectWithError(redirectTo, "Somente o Presidente ou o Vice-Presidente da casa podem abrir a votação.");
  }
  if (proposal!.status !== "EM_PAUTA") {
    redirectWithError(redirectTo, "Somente itens em pauta podem ter a votação aberta.");
  }

  const nowIso = new Date().toISOString();
  await run(
    "UPDATE proposals SET status = 'EM_VOTACAO', voting_opened_at = ?, updated_at = ? WHERE id = ? AND status = 'EM_PAUTA'",
    nowIso,
    nowIso,
    proposal!.id,
  );

  redirectWithSuccess(
    redirectTo,
    `Votação de ${proposal!.type} ${proposal!.number}/${proposal!.year} aberta. Os parlamentares da casa já podem votar.`,
  );
}

export async function closeVoting(formData: FormData): Promise<void> {
  const user = await requireUser("/plenario");
  const proposalId = parsePositiveInt(formText(formData, "proposalId"));
  if (!proposalId) redirectWithError("/plenario", "Proposição inválida.");
  const proposal = await getProposal(proposalId!);
  if (!proposal) redirectWithError("/plenario", "Proposição não encontrada.");
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), plenarioFallback(proposal!.current_house));

  if (!(await isHouseChair(user.id, proposal!.current_house))) {
    redirectWithError(redirectTo, "Somente o Presidente ou o Vice-Presidente da casa podem encerrar a votação.");
  }
  if (proposal!.status !== "EM_VOTACAO") {
    redirectWithError(redirectTo, "Esta proposição não está em votação.");
  }

  let message: string | null = null;
  let failure: string | null = null;
  try {
    message = (await finalizeVoting(proposal!.id)).message;
  } catch (error) {
    failure = errorMessage(error);
  }
  if (failure) redirectWithError(redirectTo, failure);
  redirectWithSuccess(redirectTo, message ?? "Votação encerrada.");
}

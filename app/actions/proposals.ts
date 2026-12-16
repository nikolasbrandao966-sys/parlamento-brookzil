"use server";

import { get, run } from "@/lib/db";
import { requireParliamentarian, requireUser } from "@/lib/auth";
import { getProposal } from "@/lib/data";
import {
  HOUSE_INFO,
  PROPOSAL_TYPES,
  TYPE_INFO,
  VOTE_CHOICES,
  VOTE_INFO,
  houseForRole,
  type ProposalType,
  type VoteChoice,
} from "@/lib/constants";
import { formText } from "@/lib/forms";
import { brasiliaYear, parsePositiveInt, safeRedirectPath } from "@/lib/format";
import { isEligibleVoter } from "@/lib/legislative";
import { redirectWithError, redirectWithSuccess } from "@/lib/notify";

function isProposalType(value: string): value is ProposalType {
  return (PROPOSAL_TYPES as readonly string[]).includes(value);
}

type ContentInput = {
  title: string;
  summary: string;
  text: string;
  justification: string;
  strict: boolean;
};

function validateContent(input: ContentInput): string | null {
  const { title, summary, text, justification, strict } = input;
  if (title.length > 180) return "O título deve ter no máximo 180 caracteres.";
  if (summary.length > 700) return "A ementa deve ter no máximo 700 caracteres.";
  if (text.length > 40000) return "O texto deve ter no máximo 40.000 caracteres.";
  if (justification.length > 6000) return "A justificativa deve ter no máximo 6.000 caracteres.";

  if (strict) {
    if (title.length < 8) return "O título deve ter pelo menos 8 caracteres.";
    if (summary.length < 20) return "A ementa deve ter pelo menos 20 caracteres.";
    if (text.length < 50) return "O texto da proposição deve ter pelo menos 50 caracteres.";
    if (justification.length < 10) return "A justificativa deve ter pelo menos 10 caracteres.";
  } else {
    if (title.length < 4) return "Para salvar o rascunho, informe um título com pelo menos 4 caracteres.";
    if (summary.length < 10) return "Para salvar o rascunho, escreva uma ementa com pelo menos 10 caracteres.";
    if (text.length < 20) return "Para salvar o rascunho, escreva pelo menos 20 caracteres no texto.";
  }
  return null;
}

export async function createProposal(formData: FormData): Promise<void> {
  const user = await requireParliamentarian("/proposicoes/nova");
  const typeRaw = formText(formData, "type");
  const title = formText(formData, "title");
  const summary = formText(formData, "summary");
  const text = formText(formData, "text");
  const justification = formText(formData, "justification");
  const intent = formText(formData, "intent") === "PROTOCOLAR" ? "PROTOCOLAR" : "RASCUNHO";

  if (!isProposalType(typeRaw)) {
    redirectWithError("/proposicoes/nova", "Selecione um tipo de proposição válido.");
  }
  const type = typeRaw as ProposalType;
  const contentError = validateContent({ title, summary, text, justification, strict: intent === "PROTOCOLAR" });
  if (contentError) redirectWithError("/proposicoes/nova", contentError);

  const originHouse = houseForRole(user.role);
  if (!originHouse) redirectWithError("/proposicoes/nova", "Seu cargo não permite apresentar proposições.");

  const year = brasiliaYear();
  const highest = await get<{ max_number: number | null }>(
    "SELECT MAX(number) AS max_number FROM proposals WHERE type = ? AND year = ?",
    type,
    year,
  );
  const nextNumber = (highest?.max_number ?? 0) + 1;
  const nowIso = new Date().toISOString();
  const status = intent === "PROTOCOLAR" ? "PROTOCOLADO" : "RASCUNHO";

  const inserted = await get<{ id: number }>(
    `INSERT INTO proposals
       (type, number, year, title, summary, text, justification, author_id, origin_house, current_house, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    type,
    nextNumber,
    year,
    title,
    summary,
    text,
    justification,
    user.id,
    originHouse!,
    originHouse!,
    status,
    nowIso,
    nowIso,
  );

  const proposalPath = `/proposicoes/${inserted!.id}`;
  if (status === "PROTOCOLADO") {
    redirectWithSuccess(
      proposalPath,
      `${TYPE_INFO[type].label} ${type} ${nextNumber}/${year} protocolada. Aguarde a inclusão na pauta pela Presidência da casa.`,
    );
  }
  redirectWithSuccess(proposalPath, "Rascunho salvo. Você pode editá-lo e protocolá-lo quando quiser.");
}

export async function updateProposal(formData: FormData): Promise<void> {
  const user = await requireParliamentarian("/painel");
  const proposalId = parsePositiveInt(formText(formData, "proposalId"));
  if (!proposalId) redirectWithError("/painel", "Proposição inválida.");
  const proposal = await getProposal(proposalId!);
  if (!proposal) redirectWithError("/painel", "Proposição não encontrada.");
  const editPath = `/proposicoes/${proposal!.id}/editar`;
  if (proposal!.author_id !== user.id) redirectWithError(`/proposicoes/${proposal!.id}`, "Somente o autor pode editar esta proposição.");
  if (proposal!.status !== "RASCUNHO") {
    redirectWithError(`/proposicoes/${proposal!.id}`, "Somente rascunhos podem ser editados.");
  }

  const title = formText(formData, "title");
  const summary = formText(formData, "summary");
  const text = formText(formData, "text");
  const justification = formText(formData, "justification");
  const intent = formText(formData, "intent") === "PROTOCOLAR" ? "PROTOCOLAR" : "RASCUNHO";
  const contentError = validateContent({ title, summary, text, justification, strict: intent === "PROTOCOLAR" });
  if (contentError) redirectWithError(editPath, contentError);

  const nowIso = new Date().toISOString();
  const status = intent === "PROTOCOLAR" ? "PROTOCOLADO" : "RASCUNHO";
  await run(
    "UPDATE proposals SET title = ?, summary = ?, text = ?, justification = ?, status = ?, updated_at = ? WHERE id = ? AND author_id = ? AND status = 'RASCUNHO'",
    title,
    summary,
    text,
    justification,
    status,
    nowIso,
    proposal!.id,
    user.id,
  );

  if (status === "PROTOCOLADO") {
    redirectWithSuccess(`/proposicoes/${proposal!.id}`, "Proposição protocolada e enviada à Presidência da casa.");
  }
  redirectWithSuccess(`/proposicoes/${proposal!.id}`, "Rascunho atualizado.");
}

export async function submitDraft(formData: FormData): Promise<void> {
  const user = await requireParliamentarian("/painel");
  const proposalId = parsePositiveInt(formText(formData, "proposalId"));
  if (!proposalId) redirectWithError("/painel", "Proposição inválida.");
  const proposal = await getProposal(proposalId!);
  if (!proposal) redirectWithError("/painel", "Proposição não encontrada.");
  const detailPath = `/proposicoes/${proposal!.id}`;
  if (proposal!.author_id !== user.id) redirectWithError(detailPath, "Somente o autor pode protocolar esta proposição.");
  if (proposal!.status !== "RASCUNHO") redirectWithError(detailPath, "Esta proposição já foi protocolada.");

  const contentError = validateContent({
    title: proposal!.title,
    summary: proposal!.summary,
    text: proposal!.text,
    justification: proposal!.justification,
    strict: true,
  });
  if (contentError) {
    redirectWithError(`/proposicoes/${proposal!.id}/editar`, `Antes de protocolar: ${contentError}`);
  }

  const nowIso = new Date().toISOString();
  await run(
    "UPDATE proposals SET status = 'PROTOCOLADO', updated_at = ? WHERE id = ? AND author_id = ? AND status = 'RASCUNHO'",
    nowIso,
    proposal!.id,
    user.id,
  );
  redirectWithSuccess(detailPath, "Proposição protocolada. Aguarde a inclusão na pauta pela Presidência da casa.");
}

export async function deleteDraft(formData: FormData): Promise<void> {
  const user = await requireParliamentarian("/painel");
  const proposalId = parsePositiveInt(formText(formData, "proposalId"));
  if (!proposalId) redirectWithError("/painel", "Proposição inválida.");
  const proposal = await getProposal(proposalId!);
  if (!proposal) redirectWithError("/admin/partidos", "Proposição não encontrada.");
  if (proposal!.author_id !== user.id || proposal!.status !== "RASCUNHO") {
    redirectWithError(`/proposicoes/${proposal!.id}`, "Somente o autor pode excluir um rascunho.");
  }

  await run("DELETE FROM proposals WHERE id = ? AND author_id = ? AND status = 'RASCUNHO'", proposal!.id, user.id);
  redirectWithSuccess("/painel", "Rascunho excluído.");
}

export async function castVote(formData: FormData): Promise<void> {
  const user = await requireUser("/proposicoes");
  const proposalId = parsePositiveInt(formText(formData, "proposalId"));
  if (!proposalId) redirectWithError("/proposicoes", "Proposição inválida.");
  const proposal = await getProposal(proposalId!);
  if (!proposal) redirectWithError("/proposicoes", "Proposição não encontrada.");

  const detailPath = `/proposicoes/${proposal!.id}`;
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), detailPath);
  const choiceRaw = formText(formData, "choice");

  if (proposal!.status !== "EM_VOTACAO") {
    redirectWithError(redirectTo, "Esta proposição não está em votação.");
  }
  if (!(VOTE_CHOICES as readonly string[]).includes(choiceRaw)) {
    redirectWithError(redirectTo, "Escolha uma opção de voto válida: Sim, Não ou Abstenção.");
  }
  const choice = choiceRaw as VoteChoice;

  if (user.role === "ADMIN" || !isEligibleVoter(user.role, proposal!.current_house)) {
    redirectWithError(
      redirectTo,
      `Somente ${HOUSE_INFO[proposal!.current_house].rolePlural} com conta ativa podem votar nesta fase.`,
    );
  }

  const nowIso = new Date().toISOString();
  await run(
    `INSERT INTO votes (proposal_id, user_id, house, choice, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(proposal_id, user_id) DO UPDATE SET
       choice = excluded.choice,
       house = excluded.house,
       updated_at = excluded.updated_at`,
    proposal!.id,
    user.id,
    proposal!.current_house,
    choice,
    nowIso,
    nowIso,
  );

  redirectWithSuccess(redirectTo, `Voto "${VOTE_INFO[choice].label}" registrado. Você pode alterar seu voto enquanto a votação estiver aberta.`);
}


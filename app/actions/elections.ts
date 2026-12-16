"use server";

import { get, run, transaction } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  getCandidacyByUser,
  getElectionById,
  getOpenElectionForHouse,
  listElectionCandidates,
  type CandidateRow,
  type ElectionRow,
} from "@/lib/data";
import {
  HOUSES,
  HOUSE_INFO,
  POSITIONS,
  POSITION_INFO,
  houseOf,
  type House,
  type Position,
} from "@/lib/constants";
import { formText } from "@/lib/forms";
import { errorMessage, parseDateTimeLocal, parsePositiveInt, safeRedirectPath } from "@/lib/format";
import { canManageElections, isEligibleVoter } from "@/lib/legislative";
import { redirectWithError, redirectWithSuccess } from "@/lib/notify";

function isHouse(value: string): value is House {
  return (HOUSES as readonly string[]).includes(value);
}

function isPosition(value: string): value is Position {
  return (POSITIONS as readonly string[]).includes(value);
}

function electionsPath(house: House): string {
  return `/eleicoes?casa=${house}`;
}

export async function createElection(formData: FormData): Promise<void> {
  const user = await requireUser("/eleicoes");
  const houseRaw = formText(formData, "house");
  const title = formText(formData, "title");
  const description = formText(formData, "description");
  const closesAtRaw = formText(formData, "closesAt");

  if (!isHouse(houseRaw)) redirectWithError("/eleicoes", "Selecione uma casa legislativa válida.");
  const house = houseRaw as House;
  if (!(await canManageElections(user.role, user.id, house))) {
    redirectWithError(
      "/eleicoes",
      "Somente o administrador ou o Presidente/Vice-Presidente da casa podem convocar uma eleição.",
    );
  }
  if (title.length < 8 || title.length > 140) {
    redirectWithError("/eleicoes", "O título da eleição deve ter de 8 a 140 caracteres.");
  }
  if (description.length > 700) {
    redirectWithError("/eleicoes", "A descrição deve ter no máximo 700 caracteres.");
  }
  if (await getOpenElectionForHouse(house)) {
    redirectWithError(electionsPath(house), `Já existe uma eleição aberta para a ${HOUSE_INFO[house].shortName}. Encerre-a antes de convocar outra.`);
  }

  let closesAt: string | null = null;
  if (closesAtRaw) {
    closesAt = parseDateTimeLocal(closesAtRaw);
    if (!closesAt) redirectWithError("/eleicoes", "Informe uma data prevista de encerramento válida.");
    if (new Date(closesAt).getTime() <= Date.now()) {
      redirectWithError("/eleicoes", "A data prevista de encerramento deve estar no futuro.");
    }
  }

  const nowIso = new Date().toISOString();
  await run(
    "INSERT INTO elections (house, title, description, status, created_by, created_at, closes_at) VALUES (?, ?, ?, 'ABERTA', ?, ?, ?)",
    house,
    title,
    description,
    user.id,
    nowIso,
    closesAt,
  );

  redirectWithSuccess(
    electionsPath(house),
    `Eleição convocada para a ${HOUSE_INFO[house].shortName}. Os parlamentares da casa já podem se candidatar e votar.`,
  );
}

export async function registerCandidacy(formData: FormData): Promise<void> {
  const user = await requireUser("/eleicoes");
  const electionId = parsePositiveInt(formText(formData, "electionId"));
  const positionRaw = formText(formData, "position");
  const slogan = formText(formData, "slogan");
  const election = electionId ? await getElectionById(electionId) : undefined;
  const fallback = election ? electionsPath(election.house) : "/eleicoes";
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), fallback);

  if (!election) redirectWithError("/eleicoes", "Eleição não encontrada.");
  if (election!.status !== "ABERTA") redirectWithError(redirectTo, "Esta eleição não está mais aberta.");
  if (user.role === "ADMIN" || !isEligibleVoter(user.role, election!.house)) {
    redirectWithError(
      redirectTo,
      `Somente ${HOUSE_INFO[election!.house].rolePlural} com conta ativa podem se candidatar nesta eleição.`,
    );
  }
  if (!isPosition(positionRaw)) redirectWithError(redirectTo, "Selecione um cargo válido da Mesa Diretora.");
  if (slogan.length > 140) redirectWithError(redirectTo, "O slogan deve ter no máximo 140 caracteres.");

  if (await getCandidacyByUser(election!.id, user.id)) {
    redirectWithError(redirectTo, "Você já é candidato(a) nesta eleição. Só é permitida uma candidatura por eleição.");
  }

  await run(
    "INSERT INTO candidacies (election_id, user_id, position, slogan, created_at) VALUES (?, ?, ?, ?, ?)",
    election!.id,
    user.id,
    positionRaw,
    slogan,
    new Date().toISOString(),
  );

  redirectWithSuccess(
    redirectTo,
    `Candidatura registrada para ${POSITION_INFO[positionRaw as Position].label}. Peça o voto dos colegas de casa!`,
  );
}

export async function withdrawCandidacy(formData: FormData): Promise<void> {
  const user = await requireUser("/eleicoes");
  const candidacyId = parsePositiveInt(formText(formData, "candidacyId"));
  const fallback = "/eleicoes";
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), fallback);

  if (!candidacyId) redirectWithError(redirectTo, "Candidatura inválida.");
  const candidacy = await get<{
    id: number;
    election_id: number;
    user_id: number;
    position: Position;
    election_status: string;
    house: House;
  }>(
    `SELECT c.id, c.election_id, c.user_id, c.position, e.status AS election_status, e.house
     FROM candidacies c JOIN elections e ON e.id = c.election_id WHERE c.id = ?`,
    candidacyId!,
  );
  if (!candidacy || candidacy.user_id !== user.id) redirectWithError(redirectTo, "Candidatura não encontrada.");
  if (candidacy!.election_status !== "ABERTA") redirectWithError(redirectTo, "Esta eleição já foi encerrada.");

  const votes = await get<{ total: number }>(
    "SELECT COUNT(*) AS total FROM election_votes WHERE candidacy_id = ?",
    candidacy!.id,
  );
  if ((votes?.total ?? 0) > 0) {
    redirectWithError(
      redirectTo,
      "Não é possível retirar a candidatura: ela já recebeu votos. Em caso de empate ou desistência, fale com o administrador.",
    );
  }

  await run("DELETE FROM candidacies WHERE id = ? AND user_id = ?", candidacy!.id, user.id);
  redirectWithSuccess(redirectTo, "Candidatura retirada.");
}

export async function voteElection(formData: FormData): Promise<void> {
  const user = await requireUser("/eleicoes");
  const electionId = parsePositiveInt(formText(formData, "electionId"));
  const positionRaw = formText(formData, "position");
  const candidacyId = parsePositiveInt(formText(formData, "candidacyId"));
  const election = electionId ? await getElectionById(electionId) : undefined;
  const fallback = election ? electionsPath(election.house) : "/eleicoes";
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), fallback);

  if (!election) redirectWithError("/eleicoes", "Eleição não encontrada.");
  if (election!.status !== "ABERTA") redirectWithError(redirectTo, "Esta eleição já foi encerrada.");
  if (user.role === "ADMIN" || !isEligibleVoter(user.role, election!.house)) {
    redirectWithError(
      redirectTo,
      `Somente ${HOUSE_INFO[election!.house].rolePlural} com conta ativa podem votar nesta eleição.`,
    );
  }
  if (!isPosition(positionRaw)) redirectWithError(redirectTo, "Cargo inválido.");
  if (!candidacyId) redirectWithError(redirectTo, "Selecione um candidato antes de votar.");

  const candidacy = await get<{ id: number; name: string }>(
    `SELECT c.id, u.name FROM candidacies c JOIN users u ON u.id = c.user_id
     WHERE c.id = ? AND c.election_id = ? AND c.position = ?`,
    candidacyId!,
    election!.id,
    positionRaw,
  );
  if (!candidacy) redirectWithError(redirectTo, "A candidatura escolhida não existe nesta eleição.");

  const nowIso = new Date().toISOString();
  await run(
    `INSERT INTO election_votes (election_id, position, voter_id, candidacy_id, created_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(election_id, position, voter_id) DO UPDATE SET
       candidacy_id = excluded.candidacy_id,
       created_at = excluded.created_at`,
    election!.id,
    positionRaw,
    user.id,
    candidacy!.id,
    nowIso,
  );

  redirectWithSuccess(
    redirectTo,
    `Voto registrado para ${candidacy!.name} (${POSITION_INFO[positionRaw as Position].label}). Você pode alterar o voto enquanto a eleição estiver aberta.`,
  );
}

export async function closeElection(formData: FormData): Promise<void> {
  const user = await requireUser("/eleicoes");
  const electionId = parsePositiveInt(formText(formData, "electionId"));
  if (!electionId) redirectWithError("/eleicoes", "Eleição inválida.");
  const election = await getElectionById(electionId!);
  if (!election) redirectWithError("/eleicoes", "Eleição não encontrada.");
  const redirectTo = safeRedirectPath(formData.get("redirectTo"), electionsPath(election!.house));

  if (election!.status !== "ABERTA") redirectWithError(redirectTo, "Esta eleição já foi encerrada.");
  if (!(await canManageElections(user.role, user.id, election!.house))) {
    redirectWithError(
      redirectTo,
      `Somente o administrador ou o Presidente/Vice-Presidente ${houseOf(HOUSE_INFO[election!.house].shortName)} podem encerrar esta eleição.`,
    );
  }

  let message: string | null = null;
  let failure: string | null = null;
  try {
    const elected = await transaction(async () => {
      const candidates = await listElectionCandidates(election!.id);
      const nowIso = new Date().toISOString();

      await run("UPDATE mesa_membros SET active = 0, ended_at = ? WHERE house = ? AND active = 1", nowIso, election!.house);

      const winners: CandidateRow[] = [];
      for (const position of POSITIONS) {
        // Candidates are sorted by votes DESC, then oldest candidacy first (tie-break).
        const winner = candidates.find((candidate) => candidate.position === position && candidate.votes > 0);
        if (!winner) continue;
        await run(
          "INSERT INTO mesa_membros (house, position, user_id, election_id, started_at, active) VALUES (?, ?, ?, ?, ?, 1)",
          election!.house,
          position,
          winner.user_id,
          election!.id,
          nowIso,
        );
        winners.push(winner);
      }

      await run("UPDATE elections SET status = 'ENCERRADA', closed_at = ? WHERE id = ? AND status = 'ABERTA'", nowIso, election!.id);
      return winners;
    });

    message =
      elected.length > 0
        ? `Eleição encerrada. Nova Mesa Diretora ${houseOf(HOUSE_INFO[election!.house].shortName)} empossada com ${elected.length} integrante(s).`
        : "Eleição encerrada. Nenhum cargo foi preenchido porque não houve votos válidos.";
  } catch (error) {
    failure = errorMessage(error);
  }
  if (failure) redirectWithError(redirectTo, failure);
  redirectWithSuccess(redirectTo, message ?? "Eleição encerrada.");
}


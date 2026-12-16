import { all, get, run, transaction } from "./db";
import {
  HOUSE_INFO,
  POSITIONS,
  TYPE_INFO,
  houseForRole,
  housePlace,
  roleForHouse,
  type House,
  type ParliamentaryRole,
  type Position,
  type ProposalStatus,
  type ProposalType,
  type Role,
  type VoteChoice,
} from "./constants";

export type MemberRow = {
  id: number;
  name: string;
  role: ParliamentaryRole;
  state: string | null;
  bio: string;
  photo_url: string | null;
  party_id: number | null;
  party_sigla: string | null;
  party_color: string | null;
  party_slug: string | null;
};

export type VoteRow = {
  user_id: number;
  name: string;
  state: string | null;
  photo_url: string | null;
  choice: VoteChoice;
  updated_at: string;
  party_sigla: string | null;
  party_color: string | null;
};

export type Tally = {
  house: House;
  totalMembers: number;
  voted: number;
  yes: number;
  no: number;
  abstencao: number;
  quorum: number;
  quorumMet: boolean;
  requiredYes: number | null;
  thresholdMet: boolean;
  approvedIfClosedNow: boolean;
  ruleText: string;
  votes: VoteRow[];
  missing: MemberRow[];
};

export async function getHouseMembers(house: House): Promise<MemberRow[]> {
  return await all<MemberRow>(
    `SELECT u.id, u.name, u.role, u.state, u.bio, u.photo_url, u.party_id,
            p.sigla AS party_sigla, p.color AS party_color, p.slug AS party_slug
     FROM users u
     LEFT JOIN parties p ON p.id = u.party_id
     WHERE u.status = 'ATIVO' AND u.role = ?
     ORDER BY u.name COLLATE NOCASE ASC`,
    roleForHouse(house),
  );
}

/** Counts the votes of the current round in a house and checks quorum and approval rules. */
export async function getTally(proposalId: number, house: House, type: ProposalType): Promise<Tally> {
  const members = await getHouseMembers(house);
  const memberIds = new Set(members.map((member) => member.id));
  const rawVotes = await all<VoteRow>(
    `SELECT v.user_id, v.choice, v.updated_at, u.name, u.state, u.photo_url,
            p.sigla AS party_sigla, p.color AS party_color
     FROM votes v
     JOIN users u ON u.id = v.user_id
     LEFT JOIN parties p ON p.id = u.party_id
     WHERE v.proposal_id = ? AND v.house = ? AND u.status = 'ATIVO' AND u.role = ?
     ORDER BY u.name COLLATE NOCASE ASC`,
    proposalId,
    house,
    roleForHouse(house),
  );
  const votes = rawVotes.filter((vote) => memberIds.has(vote.user_id));
  const votedIds = new Set(votes.map((vote) => vote.user_id));
  const missing = members.filter((member) => !votedIds.has(member.id));
  const yes = votes.filter((vote) => vote.choice === "SIM").length;
  const no = votes.filter((vote) => vote.choice === "NAO").length;
  const abstencao = votes.filter((vote) => vote.choice === "ABSTENCAO").length;
  const totalMembers = members.length;
  const voted = votes.length;
  const quorum = totalMembers > 0 ? Math.floor(totalMembers / 2) + 1 : 0;
  const requiredYes = type === "PEC" ? Math.ceil((totalMembers * 3) / 5) : null;
  const quorumMet = totalMembers > 0 && voted >= quorum;
  const thresholdMet =
    totalMembers > 0 && (type === "PEC" ? yes >= (requiredYes ?? 1) : yes > no);
  const approvedIfClosedNow = quorumMet && thresholdMet;

  let ruleText: string;
  if (totalMembers === 0) {
    ruleText = "Não há parlamentares ativos nesta casa.";
  } else if (type === "PEC") {
    ruleText = `Quórum: ${quorum} de ${totalMembers} votos · Aprovação: ${requiredYes} votos SIM (3/5 dos membros).`;
  } else {
    ruleText = `Quórum: ${quorum} de ${totalMembers} votos · Aprovação: mais votos SIM do que NÃO.`;
  }

  return {
    house,
    totalMembers,
    voted,
    yes,
    no,
    abstencao,
    quorum,
    quorumMet,
    requiredYes,
    thresholdMet,
    approvedIfClosedNow,
    ruleText,
    votes,
    missing,
  };
}

export type MesaMemberRow = {
  position: Position;
  user_id: number;
  name: string;
  role: Role;
  state: string | null;
  photo_url: string | null;
  party_sigla: string | null;
  party_color: string | null;
  started_at: string;
  ended_at?: string | null;
  election_id?: number | null;
};

export async function getCurrentMesa(house: House): Promise<MesaMemberRow[]> {
  return await all<MesaMemberRow>(
    `SELECT m.position, m.user_id, m.started_at, m.election_id,
            u.name, u.role, u.state, u.photo_url, p.sigla AS party_sigla, p.color AS party_color
     FROM mesa_membros m
     JOIN users u ON u.id = m.user_id
     LEFT JOIN parties p ON p.id = u.party_id
     WHERE m.house = ? AND m.active = 1
     ORDER BY CASE m.position
       WHEN 'PRESIDENTE' THEN 1
       WHEN 'VICE_PRESIDENTE' THEN 2
       WHEN 'PRIMEIRO_SECRETARIO' THEN 3
       ELSE 4 END`,
    house,
  );
}

export async function getMesaByElection(electionId: number): Promise<MesaMemberRow[]> {
  return await all<MesaMemberRow>(
    `SELECT m.position, m.user_id, m.started_at, m.ended_at, m.election_id,
            u.name, u.role, u.state, u.photo_url, p.sigla AS party_sigla, p.color AS party_color
     FROM mesa_membros m
     JOIN users u ON u.id = m.user_id
     LEFT JOIN parties p ON p.id = u.party_id
     WHERE m.election_id = ?
     ORDER BY CASE m.position
       WHEN 'PRESIDENTE' THEN 1
       WHEN 'VICE_PRESIDENTE' THEN 2
       WHEN 'PRIMEIRO_SECRETARIO' THEN 3
       ELSE 4 END`,
    electionId,
  );
}

export async function isHouseChair(userId: number, house: House): Promise<boolean> {
  const row = await get<{ ok: number }>(
    `SELECT 1 AS ok FROM mesa_membros
     WHERE house = ? AND user_id = ? AND active = 1 AND position IN ('PRESIDENTE', 'VICE_PRESIDENTE')
     LIMIT 1`,
    house,
    userId,
  );
  return Boolean(row);
}

export async function getChairedHouses(userId: number): Promise<House[]> {
  const rows = await all<{ house: House }>(
    `SELECT DISTINCT house FROM mesa_membros
     WHERE user_id = ? AND active = 1 AND position IN ('PRESIDENTE', 'VICE_PRESIDENTE')
     ORDER BY CASE house WHEN 'CAMARA' THEN 1 WHEN 'SENADO' THEN 2 ELSE 3 END`,
    userId,
  );
  return rows.map((row) => row.house);
}

export async function canManageElections(role: Role, userId: number, house: House): Promise<boolean> {
  return role === "ADMIN" || (await isHouseChair(userId, house));
}

export function isEligibleVoter(role: Role, house: House): boolean {
  return role !== "ADMIN" && houseForRole(role) === house;
}

export function canVoteOnProposal(
  user: { id: number; role: Role; status: string },
  proposal: { current_house: House },
): boolean {
  return user.status === "ATIVO" && isEligibleVoter(user.role, proposal.current_house);
}

type ProposalCore = {
  id: number;
  type: ProposalType;
  number: number;
  year: number;
  title: string;
  status: ProposalStatus;
  origin_house: House;
  current_house: House;
  author_id: number;
};

export type FinalizeResult = {
  outcome: "REJEITADO" | "REVISAO" | "FINAL";
  proposal: ProposalCore;
  tally: Tally;
  nextHouse: House | null;
  finalStatus: "REJEITADO" | "APROVADA" | "PROMULGADA" | null;
  message: string;
};

/**
 * Closes the current voting round, applies quorum/threshold rules and advances the proposal:
 * rejection ends the matter; approval in the origin federal house sends it to revision;
 * approval in the revising house (or in the Assembly) concludes it.
 */
export async function finalizeVoting(proposalId: number): Promise<FinalizeResult> {
  return await transaction(async () => {
    const proposal = await get<ProposalCore>(
      "SELECT id, type, number, year, title, status, origin_house, current_house, author_id FROM proposals WHERE id = ?",
      proposalId,
    );
    if (!proposal) throw new Error("Proposição não encontrada.");
    if (proposal.status !== "EM_VOTACAO") {
      throw new Error("Esta proposição não está em votação.");
    }

    const tally = await getTally(proposal.id, proposal.current_house, proposal.type);
    const now = new Date().toISOString();
    const label = `${proposal.type} ${proposal.number}/${proposal.year}`;
    const houseName = HOUSE_INFO[proposal.current_house].shortName;
    const score = `${tally.yes} SIM, ${tally.no} NÃO e ${tally.abstencao} abstenções`;

    if (!tally.approvedIfClosedNow) {
      const reason = !tally.quorumMet
        ? `Quórum não atingido (${tally.voted} de ${tally.quorum} votos necessários).`
        : proposal.type === "PEC"
          ? `Não alcançou ${tally.requiredYes} votos SIM.`
          : "Teve mais votos NÃO do que SIM.";
      await run(
        "UPDATE proposals SET status = 'REJEITADO', voting_closed_at = ?, updated_at = ? WHERE id = ?",
        now,
        now,
        proposal.id,
      );
      return {
        outcome: "REJEITADO",
        proposal,
        tally,
        nextHouse: null,
        finalStatus: "REJEITADO",
        message: `${label} foi rejeitada na ${houseName} (${score}). ${reason}`,
      };
    }

    const isState = proposal.origin_house === "ASSEMBLEIA";
    const needsRevision =
      !isState && proposal.type !== "REQ" && proposal.current_house === proposal.origin_house;

    if (needsRevision) {
      const nextHouse: House = proposal.origin_house === "CAMARA" ? "SENADO" : "CAMARA";
      await run(
        "UPDATE proposals SET status = 'PROTOCOLADO', current_house = ?, pauta_at = NULL, pauta_order = NULL, voting_closed_at = ?, updated_at = ? WHERE id = ?",
        nextHouse,
        now,
        now,
        proposal.id,
      );
      return {
        outcome: "REVISAO",
        proposal,
        tally,
        nextHouse,
        finalStatus: null,
        message: `${label} foi aprovada ${housePlace(houseName)} (${score}) e segue para revisão ${housePlace(HOUSE_INFO[nextHouse].shortName)}.`,
      };
    }

    const finalStatus = proposal.type === "PEC" ? "PROMULGADA" : "APROVADO";
    await run(
      "UPDATE proposals SET status = ?, pauta_at = NULL, pauta_order = NULL, voting_closed_at = ?, updated_at = ? WHERE id = ?",
      finalStatus,
      now,
      now,
      proposal.id,
    );
    const finalMessage =
      finalStatus === "PROMULGADA"
        ? `${label} foi aprovada em votação final (${score}) e promulgada.`
        : `${label} foi aprovada em votação final (${score}).`;
    return {
      outcome: "FINAL",
      proposal,
      tally,
      nextHouse: null,
      finalStatus,
      message: finalMessage,
    };
  });
}

export function describeProposalType(type: ProposalType): string {
  return TYPE_INFO[type].label;
}

export function orderPositions(rows: MesaMemberRow[]): MesaMemberRow[] {
  const order = new Map<Position, number>(POSITIONS.map((position, index) => [position, index]));
  return [...rows].sort((a, b) => (order.get(a.position) ?? 99) - (order.get(b.position) ?? 99));
}

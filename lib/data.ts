import { all, get, type DbValue } from "./db";
import type { MemberRow, MesaMemberRow } from "./legislative";
import type {
  House,
  ParliamentaryRole,
  Position,
  ProposalStatus,
  ProposalType,
  Role,
  UserStatus,
  VoteChoice,
} from "./constants";

// ---------------------------------------------------------------------------
// Proposições
// ---------------------------------------------------------------------------

export type ProposalRow = {
  id: number;
  type: ProposalType;
  number: number;
  year: number;
  title: string;
  summary: string;
  text: string;
  justification: string;
  author_id: number;
  origin_house: House;
  current_house: House;
  status: ProposalStatus;
  pauta_at: string | null;
  pauta_order: number | null;
  voting_opened_at: string | null;
  voting_closed_at: string | null;
  created_at: string;
  updated_at: string;
  author_name: string;
  author_role: Role;
  author_state: string | null;
  author_bio: string;
  author_photo_url: string | null;
  party_sigla: string | null;
  party_name: string | null;
  party_color: string | null;
  party_slug: string | null;
};

const PROPOSAL_SELECT = `
  SELECT pr.id, pr.type, pr.number, pr.year, pr.title, pr.summary, pr.text, pr.justification,
         pr.author_id, pr.origin_house, pr.current_house, pr.status, pr.pauta_at, pr.pauta_order,
         pr.voting_opened_at, pr.voting_closed_at, pr.created_at, pr.updated_at,
         u.name AS author_name, u.role AS author_role, u.state AS author_state, u.bio AS author_bio,
         u.photo_url AS author_photo_url,
         p.sigla AS party_sigla, p.name AS party_name, p.color AS party_color, p.slug AS party_slug
  FROM proposals pr
  JOIN users u ON u.id = pr.author_id
  LEFT JOIN parties p ON p.id = u.party_id
`;

export type ProposalFilters = {
  house?: House | null;
  type?: ProposalType | null;
  status?: ProposalStatus | null;
  q?: string | null;
  limit?: number;
};

export async function listProposals(filters: ProposalFilters = {}): Promise<ProposalRow[]> {
  const where: string[] = ["pr.status <> 'RASCUNHO'"];
  const params: DbValue[] = [];
  if (filters.house) {
    where.push("pr.current_house = ?");
    params.push(filters.house);
  }
  if (filters.type) {
    where.push("pr.type = ?");
    params.push(filters.type);
  }
  if (filters.status) {
    where.push("pr.status = ?");
    params.push(filters.status);
  }
  if (filters.q) {
    where.push("(LOWER(pr.title) LIKE ? OR LOWER(pr.summary) LIKE ? OR LOWER(u.name) LIKE ? OR CAST(pr.number AS TEXT) LIKE ?)");
    const term = `%${String(filters.q).toLowerCase()}%`;
    params.push(term, term, term, term);
  }
  const limit = Math.min(Math.max(filters.limit ?? 60, 1), 200);
  return await all<ProposalRow>(
    `${PROPOSAL_SELECT} WHERE ${where.join(" AND ")} ORDER BY pr.created_at DESC, pr.id DESC LIMIT ?`,
    ...params,
    limit,
  );
}

export async function listProposalsByAuthor(authorId: number, limit = 50): Promise<ProposalRow[]> {
  return await all<ProposalRow>(
    `${PROPOSAL_SELECT} WHERE pr.author_id = ? ORDER BY pr.updated_at DESC, pr.id DESC LIMIT ?`,
    authorId,
    limit,
  );
}

export async function getProposal(id: number): Promise<ProposalRow | undefined> {
  return await get<ProposalRow>(`${PROPOSAL_SELECT} WHERE pr.id = ?`, id);
}

export async function listAgenda(house: House): Promise<ProposalRow[]> {
  return await all<ProposalRow>(
    `${PROPOSAL_SELECT}
     WHERE pr.current_house = ? AND pr.status IN ('EM_PAUTA', 'EM_VOTACAO')
     ORDER BY CASE pr.status WHEN 'EM_VOTACAO' THEN 0 ELSE 1 END,
              COALESCE(pr.pauta_at, pr.created_at) ASC,
              COALESCE(pr.pauta_order, 999) ASC,
              pr.id ASC`,
    house,
  );
}

export async function listAwaitingAgenda(house: House): Promise<ProposalRow[]> {
  return await all<ProposalRow>(
    `${PROPOSAL_SELECT}
     WHERE pr.current_house = ? AND pr.status = 'PROTOCOLADO'
     ORDER BY pr.updated_at ASC, pr.id ASC`,
    house,
  );
}

export async function listOpenVoting(limit = 10): Promise<ProposalRow[]> {
  return await all<ProposalRow>(
    `${PROPOSAL_SELECT}
     WHERE pr.status = 'EM_VOTACAO'
     ORDER BY COALESCE(pr.voting_opened_at, pr.updated_at) ASC, pr.id ASC
     LIMIT ?`,
    limit,
  );
}

export async function listProposalsByParty(partyId: number, limit = 6): Promise<ProposalRow[]> {
  return await all<ProposalRow>(
    `${PROPOSAL_SELECT} WHERE pr.status <> 'RASCUNHO' AND u.party_id = ? ORDER BY pr.created_at DESC, pr.id DESC LIMIT ?`,
    partyId,
    limit,
  );
}

export async function countProposalsByStatus(status: ProposalStatus): Promise<number> {
  const row = await get<{ total: number }>("SELECT COUNT(*) AS total FROM proposals WHERE status = ?", status);
  return row?.total ?? 0;
}

// ---------------------------------------------------------------------------
// Partidos
// ---------------------------------------------------------------------------

export type PartyRow = {
  id: number;
  slug: string;
  sigla: string;
  name: string;
  number: number;
  color: string;
  ideology: string;
  description: string;
  leader_id: number | null;
  vice_leader_id: number | null;
  photo_url: string | null;
  created_at: string;
  leader_name: string | null;
  leader_role: Role | null;
  leader_state: string | null;
  leader_bio: string | null;
  leader_photo_url: string | null;
  vice_leader_name: string | null;
  vice_leader_role: Role | null;
  vice_leader_state: string | null;
  vice_leader_photo_url: string | null;
  member_count: number;
  proposal_count: number;
  pending_count: number;
};

const PARTY_SELECT = `
  SELECT p.id, p.slug, p.sigla, p.name, p.number, p.color, p.ideology, p.description,
         p.leader_id, p.vice_leader_id, p.photo_url, p.created_at,
         l.name AS leader_name, l.role AS leader_role, l.state AS leader_state, l.bio AS leader_bio,
         l.photo_url AS leader_photo_url,
         vl.name AS vice_leader_name, vl.role AS vice_leader_role, vl.state AS vice_leader_state,
         vl.photo_url AS vice_leader_photo_url,
         (SELECT COUNT(*) FROM users u WHERE u.party_id = p.id AND u.status = 'ATIVO') AS member_count,
         (SELECT COUNT(*) FROM proposals pr JOIN users u ON u.id = pr.author_id
           WHERE u.party_id = p.id AND pr.status <> 'RASCUNHO') AS proposal_count,
         (SELECT COUNT(*) FROM membership_requests mr WHERE mr.party_id = p.id AND mr.status = 'PENDENTE') AS pending_count
  FROM parties p
  LEFT JOIN users l ON l.id = p.leader_id
  LEFT JOIN users vl ON vl.id = p.vice_leader_id
`;

export async function listParties(): Promise<PartyRow[]> {
  return await all<PartyRow>(`${PARTY_SELECT} ORDER BY LOWER(p.name) ASC`);
}

export async function getPartyBySlug(slug: string): Promise<PartyRow | undefined> {
  return await get<PartyRow>(`${PARTY_SELECT} WHERE p.slug = ?`, slug);
}

export async function getPartyById(id: number): Promise<PartyRow | undefined> {
  return await get<PartyRow>(`${PARTY_SELECT} WHERE p.id = ?`, id);
}

export async function getPartyMembers(partyId: number): Promise<MemberRow[]> {
  return await all<MemberRow>(
    `SELECT u.id, u.name, u.role, u.state, u.bio, u.photo_url, u.party_id,
            p.sigla AS party_sigla, p.color AS party_color, p.slug AS party_slug
     FROM users u
     JOIN parties p ON p.id = u.party_id
     WHERE u.party_id = ? AND u.status = 'ATIVO'
     ORDER BY CASE u.role WHEN 'DEPUTADO_FEDERAL' THEN 1 WHEN 'SENADOR' THEN 2 ELSE 3 END,
              LOWER(u.name) ASC`,
    partyId,
  );
}

export type ParliamentarianOption = {
  id: number;
  name: string;
  role: Role;
  state: string | null;
  party_id: number | null;
  party_sigla: string | null;
  party_name: string | null;
  party_color: string | null;
  leads_party_id: number | null;
  leads_party_sigla: string | null;
};

export async function listActiveParliamentarians(): Promise<ParliamentarianOption[]> {
  return await all<ParliamentarianOption>(
    `SELECT u.id, u.name, u.role, u.state, u.party_id,
            p.sigla AS party_sigla, p.name AS party_name, p.color AS party_color,
            lp.id AS leads_party_id, lp.sigla AS leads_party_sigla
     FROM users u
     LEFT JOIN parties p ON p.id = u.party_id
     LEFT JOIN parties lp ON lp.leader_id = u.id
     WHERE u.status = 'ATIVO' AND u.role <> 'ADMIN'
     ORDER BY CASE u.role WHEN 'DEPUTADO_FEDERAL' THEN 1 WHEN 'SENADOR' THEN 2 ELSE 3 END,
              LOWER(u.name) ASC`,
  );
}

export type MembershipRequestRow = {
  id: number;
  user_id: number;
  party_id: number;
  message: string;
  status: string;
  created_at: string;
  user_name: string;
  user_role: Role;
  user_state: string | null;
  user_photo_url: string | null;
  current_party_sigla: string | null;
  current_party_color: string | null;
  target_party_sigla: string;
  target_party_name: string;
  target_party_color: string;
  target_party_slug: string;
  target_party_leader_id: number | null;
};

export async function listPendingMembershipRequests(partyId?: number): Promise<MembershipRequestRow[]> {
  const rows = await all<MembershipRequestRow>(
    `SELECT mr.id, mr.user_id, mr.party_id, mr.message, mr.status, mr.created_at,
            u.name AS user_name, u.role AS user_role, u.state AS user_state,
            u.photo_url AS user_photo_url,
            cur.sigla AS current_party_sigla, cur.color AS current_party_color,
            tp.sigla AS target_party_sigla, tp.name AS target_party_name,
            tp.color AS target_party_color, tp.slug AS target_party_slug,
            tp.leader_id AS target_party_leader_id
     FROM membership_requests mr
     JOIN users u ON u.id = mr.user_id
     JOIN parties tp ON tp.id = mr.party_id
     LEFT JOIN parties cur ON cur.id = u.party_id
     WHERE mr.status = 'PENDENTE'
     ORDER BY mr.created_at ASC, mr.id ASC`,
  );
  return partyId ? rows.filter((row) => row.party_id === partyId) : rows;
}

export type UserPendingRequest = {
  id: number;
  party_id: number;
  message: string;
  created_at: string;
  target_party_slug: string;
  target_party_sigla: string;
  target_party_name: string;
  target_party_color: string;
};

export async function getPendingRequestForUser(userId: number): Promise<UserPendingRequest | undefined> {
  return await get<UserPendingRequest>(
    `SELECT mr.id, mr.party_id, mr.message, mr.created_at,
            tp.slug AS target_party_slug, tp.sigla AS target_party_sigla,
            tp.name AS target_party_name, tp.color AS target_party_color
     FROM membership_requests mr
     JOIN parties tp ON tp.id = mr.party_id
     WHERE mr.user_id = ? AND mr.status = 'PENDENTE'
     LIMIT 1`,
    userId,
  );
}

// ---------------------------------------------------------------------------
// Eleições e Mesa Diretora
// ---------------------------------------------------------------------------

export type ElectionRow = {
  id: number;
  house: House;
  title: string;
  description: string;
  status: "ABERTA" | "ENCERRADA";
  created_by: number | null;
  created_at: string;
  closes_at: string | null;
  closed_at: string | null;
  creator_name: string | null;
};

export type CandidateRow = {
  id: number;
  election_id: number;
  user_id: number;
  position: Position;
  slogan: string;
  created_at: string;
  name: string;
  role: Role;
  state: string | null;
  photo_url: string | null;
  party_sigla: string | null;
  party_name: string | null;
  party_color: string | null;
  party_slug: string | null;
  votes: number;
};

export type ElectionVoteRow = {
  id: number;
  election_id: number;
  position: Position;
  voter_id: number;
  candidacy_id: number;
  created_at: string;
};

export async function listElections(house?: House | null): Promise<ElectionRow[]> {
  const params: DbValue[] = [];
  let where = "";
  if (house) {
    where = "WHERE e.house = ?";
    params.push(house);
  }
  return await all<ElectionRow>(
    `SELECT e.id, e.house, e.title, e.description, e.status, e.created_by, e.created_at, e.closes_at, e.closed_at,
            u.name AS creator_name
     FROM elections e
     LEFT JOIN users u ON u.id = e.created_by
     ${where}
     ORDER BY CASE e.status WHEN 'ABERTA' THEN 0 ELSE 1 END,
              COALESCE(e.closed_at, e.created_at) DESC, e.id DESC`,
    ...params,
  );
}

export async function getElectionById(id: number): Promise<ElectionRow | undefined> {
  return await get<ElectionRow>(
    `SELECT e.id, e.house, e.title, e.description, e.status, e.created_by, e.created_at, e.closes_at, e.closed_at,
            u.name AS creator_name
     FROM elections e
     LEFT JOIN users u ON u.id = e.created_by
     WHERE e.id = ?`,
    id,
  );
}

export async function getOpenElectionForHouse(house: House): Promise<ElectionRow | undefined> {
  return await get<ElectionRow>(
    `SELECT e.id, e.house, e.title, e.description, e.status, e.created_by, e.created_at, e.closes_at, e.closed_at,
            u.name AS creator_name
     FROM elections e
     LEFT JOIN users u ON u.id = e.created_by
     WHERE e.house = ? AND e.status = 'ABERTA'
     ORDER BY e.created_at DESC LIMIT 1`,
    house,
  );
}

export async function listOpenElections(): Promise<ElectionRow[]> {
  return await all<ElectionRow>(
    `SELECT e.id, e.house, e.title, e.description, e.status, e.created_by, e.created_at, e.closes_at, e.closed_at,
            u.name AS creator_name
     FROM elections e
     LEFT JOIN users u ON u.id = e.created_by
     WHERE e.status = 'ABERTA'
     ORDER BY e.created_at DESC`,
  );
}

export async function listElectionCandidates(electionId: number): Promise<CandidateRow[]> {
  return await all<CandidateRow>(
    `SELECT c.id, c.election_id, c.user_id, c.position, c.slogan, c.created_at,
            u.name, u.role, u.state, u.photo_url,
            p.sigla AS party_sigla, p.name AS party_name, p.color AS party_color, p.slug AS party_slug,
            (SELECT COUNT(*) FROM election_votes ev WHERE ev.candidacy_id = c.id) AS votes
     FROM candidacies c
     JOIN users u ON u.id = c.user_id
     LEFT JOIN parties p ON p.id = u.party_id
     WHERE c.election_id = ?
     ORDER BY CASE c.position
                WHEN 'PRESIDENTE' THEN 1
                WHEN 'VICE_PRESIDENTE' THEN 2
                WHEN 'PRIMEIRO_SECRETARIO' THEN 3
                ELSE 4 END,
              votes DESC, c.created_at ASC, c.id ASC`,
    electionId,
  );
}

export async function getElectionVotesForVoter(electionId: number, voterId: number): Promise<ElectionVoteRow[]> {
  return await all<ElectionVoteRow>(
    "SELECT id, election_id, position, voter_id, candidacy_id, created_at FROM election_votes WHERE election_id = ? AND voter_id = ?",
    electionId,
    voterId,
  );
}

export async function getCandidacyByUser(electionId: number, userId: number): Promise<CandidateRow | undefined> {
  const candidates = await listElectionCandidates(electionId);
  return candidates.find((candidate) => candidate.user_id === userId);
}

export async function getElectionWinners(electionId: number): Promise<MesaMemberRow[]> {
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

// ---------------------------------------------------------------------------
// Administração e painel pessoal
// ---------------------------------------------------------------------------

export type UserListRow = {
  id: number;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  state: string | null;
  bio: string;
  photo_url: string | null;
  created_at: string;
  approved_at: string | null;
  party_id: number | null;
  party_sigla: string | null;
  party_color: string | null;
  party_slug: string | null;
  requested_party_id: number | null;
  requested_party_sigla: string | null;
  requested_party_name: string | null;
  requested_party_color: string | null;
  requested_party_slug: string | null;
};

const USER_LIST_SELECT = `
  SELECT u.id, u.name, u.email, u.role, u.status, u.state, u.bio, u.photo_url, u.created_at, u.approved_at, u.party_id, u.requested_party_id,
         cur.sigla AS party_sigla, cur.color AS party_color, cur.slug AS party_slug,
         req.sigla AS requested_party_sigla, req.name AS requested_party_name,
         req.color AS requested_party_color, req.slug AS requested_party_slug
  FROM users u
  LEFT JOIN parties cur ON cur.id = u.party_id
  LEFT JOIN parties req ON req.id = u.requested_party_id
`;

export async function listPendingUsers(): Promise<UserListRow[]> {
  return await all<UserListRow>(
    `${USER_LIST_SELECT} WHERE u.status = 'PENDENTE' ORDER BY u.created_at ASC, u.id ASC`,
  );
}

export async function listActiveParliamentarianUsers(): Promise<UserListRow[]> {
  return await all<UserListRow>(
    `${USER_LIST_SELECT}
     WHERE u.status = 'ATIVO' AND u.role <> 'ADMIN'
     ORDER BY CASE u.role WHEN 'DEPUTADO_FEDERAL' THEN 1 WHEN 'SENADOR' THEN 2 ELSE 3 END,
              LOWER(u.name) ASC`,
  );
}

export async function getUserById(id: number): Promise<UserListRow | undefined> {
  return await get<UserListRow>(`${USER_LIST_SELECT} WHERE u.id = ?`, id);
}

export async function getUserVotes(userId: number, limit = 8): Promise<Array<{
  proposal_id: number;
  choice: VoteChoice;
  updated_at: string;
  house: House;
  type: ProposalType;
  number: number;
  year: number;
  title: string;
  status: ProposalStatus;
}>> {
  return await all(
    `SELECT v.proposal_id, v.choice, v.updated_at, v.house, pr.type, pr.number, pr.year, pr.title, pr.status
     FROM votes v
     JOIN proposals pr ON pr.id = v.proposal_id
     WHERE v.user_id = ?
     ORDER BY v.updated_at DESC, v.id DESC
     LIMIT ?`,
    userId,
    limit,
  );
}

export type HomeStats = {
  deputies: number;
  senators: number;
  stateDeputies: number;
  activeParliamentarians: number;
  parties: number;
  proposals: number;
  openVotes: number;
  openElections: number;
};

export async function getHomeStats(): Promise<HomeStats> {
  const count = async (sql: string): Promise<number> => (await get<{ total: number }>(sql))?.total ?? 0;
  const deputies = await count("SELECT COUNT(*) AS total FROM users WHERE role = 'DEPUTADO_FEDERAL' AND status = 'ATIVO'");
  const senators = await count("SELECT COUNT(*) AS total FROM users WHERE role = 'SENADOR' AND status = 'ATIVO'");
  const stateDeputies = await count("SELECT COUNT(*) AS total FROM users WHERE role = 'DEPUTADO_ESTADUAL' AND status = 'ATIVO'");
  return {
    deputies,
    senators,
    stateDeputies,
    activeParliamentarians: deputies + senators + stateDeputies,
    parties: await count("SELECT COUNT(*) AS total FROM parties"),
    proposals: await count("SELECT COUNT(*) AS total FROM proposals WHERE status <> 'RASCUNHO'"),
    openVotes: await count("SELECT COUNT(*) AS total FROM proposals WHERE status = 'EM_VOTACAO'"),
    openElections: await count("SELECT COUNT(*) AS total FROM elections WHERE status = 'ABERTA'"),
  };
}

export type PartyMemberWithStatus = MemberRow & {
  email?: string;
};

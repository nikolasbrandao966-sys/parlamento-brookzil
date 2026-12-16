import type { Metadata } from "next";
import Link from "next/link";
import {
  closeElection,
  createElection,
  registerCandidacy,
  voteElection,
  withdrawCandidacy,
} from "@/app/actions/elections";
import { Avatar, HouseBadge, PartyTag } from "@/components/Badges";
import { Icon } from "@/components/Icon";
import { Flash } from "@/components/Notice";
import { getCurrentUser, type SessionUser } from "@/lib/auth";
import {
  HOUSES,
  HOUSE_INFO,
  POSITIONS,
  POSITION_INFO,
  housePlace,
  type House,
  type Position,
} from "@/lib/constants";
import {
  getElectionVotesForVoter,
  getElectionWinners,
  getOpenElectionForHouse,
  listElectionCandidates,
  listElections,
  type CandidateRow,
  type ElectionRow,
} from "@/lib/data";
import { formatDateTime, pluralize } from "@/lib/format";
import {
  canManageElections,
  getCurrentMesa,
  isEligibleVoter,
  type MesaMemberRow,
} from "@/lib/legislative";

export const metadata: Metadata = { title: "Eleições e Mesa Diretora" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isHouse(value: string | undefined): value is House {
  return Boolean(value && (HOUSES as readonly string[]).includes(value));
}

export default async function ElectionsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const casaRaw = first(sp.casa);
  const houseFilter: House | null = isHouse(casaRaw) ? casaRaw : null;
  const user = await getCurrentUser();

  const elections = await listElections(houseFilter);
  const openElections = elections.filter((election) => election.status === "ABERTA");
  const closedElections = elections.filter((election) => election.status === "ENCERRADA").slice(0, 6);

  const createOptions: House[] = [];
  for (const house of HOUSES) {
    if (
      user &&
      (await canManageElections(user.role, user.id, house)) &&
      !(await getOpenElectionForHouse(house))
    ) {
      createOptions.push(house);
    }
  }

  const openElectionData = await Promise.all(
    openElections.map(async (election) => ({
      election,
      candidates: await listElectionCandidates(election.id),
      voteRows: user ? await getElectionVotesForVoter(election.id, user.id) : [],
      currentMesa: await getCurrentMesa(election.house),
      canManage: Boolean(user && (await canManageElections(user.role, user.id, election.house))),
    })),
  );

  const listPath = houseFilter ? `/eleicoes?casa=${houseFilter}` : "/eleicoes";

  return (
    <>
      <section className="page-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <span>Eleições</span>
          </div>
          <div className="banner-row">
            <div>
              <h1>Eleições e Mesa Diretora</h1>
              <p>
                A cada biênio, cada casa elege Presidente, Vice-Presidente e Secretários. O Presidente
                eleito passa a definir a pauta e a abrir e encerrar as votações da casa.
              </p>
            </div>
            <Link href="/plenario" className="btn btn-gold">
              <Icon name="gavel" /> Ir para o plenário
            </Link>
          </div>
        </div>
      </section>

      <div className="container page-body">
        <Flash sucesso={first(sp.sucesso)} erro={first(sp.erro)} />

        <div className="house-tabs" aria-label="Filtrar eleições por casa">
          <Link href="/eleicoes" className={`house-tab${!houseFilter ? " active" : ""}`}>
            <span className="house-tab-dot" style={{ backgroundColor: "#0f3d2e" }} aria-hidden="true" />
            <span>
              <strong>Todas as casas</strong>
              <small>Congresso e Assembleia</small>
            </span>
          </Link>
          {HOUSES.map((item) => {
            const info = HOUSE_INFO[item];
            return (
              <Link
                key={item}
                href={`/eleicoes?casa=${item}`}
                className={`house-tab${houseFilter === item ? " active" : ""}`}
                style={houseFilter === item ? { borderColor: info.color } : undefined}
              >
                <span className="house-tab-dot" style={{ backgroundColor: info.color }} aria-hidden="true" />
                <span>
                  <strong>{info.shortName}</strong>
                  <small>{info.rolePlural}</small>
                </span>
              </Link>
            );
          })}
        </div>

        {user && createOptions.length > 0 && (
          <details className="card create-election">
            <summary>
              <span className="create-election-icon">
                <Icon name="plus" size={18} />
              </span>
              <span className="create-election-title">
                <span className="eyebrow">Convocar eleição</span>
                <strong>Nova eleição da Mesa Diretora</strong>
              </span>
              <span className="create-election-hint">
                Abrir formulário <Icon name="chevron-down" size={16} />
              </span>
            </summary>
            <form action={createElection} className="create-election-form">
              <div className="field">
                <label htmlFor="election-house">Casa legislativa *</label>
                <select id="election-house" name="house" className="select" required>
                  {createOptions.map((house) => (
                    <option key={house} value={house}>
                      {HOUSE_INFO[house].name}
                    </option>
                  ))}
                </select>
                <span className="field-hint">Só é permitida uma eleição aberta por casa.</span>
              </div>
              <div className="field">
                <label htmlFor="election-title">Título *</label>
                <input
                  id="election-title"
                  name="title"
                  type="text"
                  className="input"
                  placeholder="Ex.: Eleição da Mesa Diretora — Biênio 2027–2028"
                  minLength={8}
                  maxLength={140}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="election-closes">Encerramento previsto</label>
                <input
                  id="election-closes"
                  name="closesAt"
                  type="datetime-local"
                  className="input"
                />
                <span className="field-hint">
                  Opcional. A eleição é encerrada manualmente pelo administrador ou pela Presidência da
                  casa.
                </span>
              </div>
              <div className="field span-2">
                <label htmlFor="election-description">Descrição</label>
                <textarea
                  id="election-description"
                  name="description"
                  className="textarea textarea-short"
                  rows={3}
                  maxLength={700}
                  placeholder="Explique as regras, o contexto político ou o que está em jogo nesta eleição."
                />
              </div>
              <div className="form-actions span-2">
                <button type="submit" className="btn btn-primary">
                  <Icon name="ballot" size={17} /> Convocar eleição
                </button>
                <span className="field-hint">
                  Os parlamentares da casa poderão se candidatar e votar enquanto a eleição estiver
                  aberta.
                </span>
              </div>
            </form>
          </details>
        )}

        <div className="results-bar results-bar-top">
          <span>
            <strong>{pluralize(openElections.length, "eleição aberta", "eleições abertas")}</strong>
            {houseFilter ? ` ${housePlace(HOUSE_INFO[houseFilter].shortName)}` : " no Parlamento"}
          </span>
          <span className="results-note">
            Candidaturas e votos podem ser alterados enquanto a eleição estiver aberta.
          </span>
        </div>

        {openElections.length === 0 ? (
          <div className="card empty-state">
            <span className="empty-icon">
              <Icon name="ballot" size={26} />
            </span>
            <h3>Nenhuma eleição aberta no momento.</h3>
            <p>
              Quando o administrador ou a Presidência de uma casa convocar uma eleição, ela aparecerá
              aqui para candidaturas e votação.
            </p>
          </div>
        ) : (
          <div className="stack-lg">
            {openElectionData.map(({ election, candidates, voteRows, currentMesa, canManage }) => {
              const votesByPosition = new Map<Position, number>(
                voteRows.map((row) => [row.position, row.candidacy_id]),
              );
              return (
                <ElectionCard
                  key={election.id}
                  election={election}
                  candidates={candidates}
                  votesByPosition={votesByPosition}
                  currentMesa={currentMesa}
                  user={user}
                  canManage={canManage}
                  redirectTo={listPath}
                />
              );
            })}
          </div>
        )}

        {closedElections.length > 0 && (
          <section className="closed-section" aria-labelledby="closed-title">
            <div className="section-head compact">
              <div>
                <span className="eyebrow">Memória do Parlamento</span>
                <h2 className="section-title" id="closed-title">
                  Eleições encerradas
                </h2>
              </div>
            </div>
            <div className="stack-lg">
              {closedElections.map((election) => (
                <ClosedElectionCard key={election.id} election={election} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function ElectionCard({
  election,
  candidates,
  votesByPosition,
  currentMesa,
  user,
  canManage,
  redirectTo,
}: {
  election: ElectionRow;
  candidates: CandidateRow[];
  votesByPosition: Map<Position, number>;
  currentMesa: MesaMemberRow[];
  user: SessionUser | null;
  canManage: boolean;
  redirectTo: string;
}) {
  const info = HOUSE_INFO[election.house];
  const eligible = Boolean(user && user.role !== "ADMIN" && isEligibleVoter(user.role, election.house));
  const myCandidacy = user ? candidates.find((candidate) => candidate.user_id === user.id) : undefined;
  const rolesWithCandidates = POSITIONS.filter((position) =>
    candidates.some((candidate) => candidate.position === position),
  );

  return (
    <article className="card election-card">
      <div className="election-head">
        <div className="election-head-main">
          <div className="proposal-banner-tags">
            <HouseBadge house={election.house} />
            <span className="badge tone-success">
              <span className="pulse-dot" aria-hidden="true" /> Aberta
            </span>
            <span className="badge tone-neutral">
              <Icon name="users" size={13} /> {info.rolePlural}
            </span>
          </div>
          <h3 className="election-title">{election.title}</h3>
          {election.description && <p className="election-desc">{election.description}</p>}
          <div className="election-meta">
            <span>
              <Icon name="calendar" size={15} /> Encerramento previsto:{" "}
              <strong>{election.closes_at ? formatDateTime(election.closes_at) : "a definir"}</strong>
            </span>
            <span>
              <Icon name="users" size={15} /> Convocada por <strong>{election.creator_name ?? "Administração"}</strong>
            </span>
          </div>
        </div>

        {canManage && (
          <form action={closeElection} className="election-close-form">
            <input type="hidden" name="electionId" value={election.id} />
            <input type="hidden" name="redirectTo" value={redirectTo} />
            <button type="submit" className="btn btn-danger">
              <Icon name="gavel" size={17} /> Encerrar e proclamar eleitos
            </button>
            <span className="field-hint">
              Ao encerrar, os mais votados de cada cargo são empossados e substituem a Mesa atual.
            </span>
          </form>
        )}
      </div>

      {currentMesa.length > 0 && (
        <div className="election-current-mesa">
          <span className="mini-label">Mesa em exercício até o encerramento</span>
          <div className="election-mesa-list">
            {currentMesa.map((member) => (
              <span key={member.position} className="election-mesa-item">
                <strong>{POSITION_INFO[member.position].shortLabel}:</strong> {member.name}
                {member.party_sigla ? ` (${member.party_sigla})` : ""}
              </span>
            ))}
          </div>
        </div>
      )}

      {eligible && !myCandidacy && (
        <form action={registerCandidacy} className="candidacy-box">
          <input type="hidden" name="electionId" value={election.id} />
          <input type="hidden" name="redirectTo" value={redirectTo} />
          <div className="candidacy-box-title">
            <span className="candidacy-icon">
              <Icon name="flag" size={18} />
            </span>
            <div>
              <strong>Quer disputar a Mesa?</strong>
              <span>Registre uma candidatura para um dos cargos. É permitida uma por eleição.</span>
            </div>
          </div>
          <div className="candidacy-fields">
            <div className="field">
              <label htmlFor={`cargo-${election.id}`}>Cargo</label>
              <select id={`cargo-${election.id}`} name="position" className="select select-sm" required defaultValue="">
                <option value="" disabled>
                  Escolha o cargo
                </option>
                {POSITIONS.map((position) => (
                  <option key={position} value={position}>
                    {POSITION_INFO[position].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field candidacy-slogan">
              <label htmlFor={`slogan-${election.id}`}>Slogan (opcional)</label>
              <input
                id={`slogan-${election.id}`}
                type="text"
                name="slogan"
                className="input select-sm"
                placeholder="Ex.: Experiência e diálogo por Brookhaven"
                maxLength={140}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm">
              <Icon name="flag" size={15} /> Registrar candidatura
            </button>
          </div>
        </form>
      )}

      {myCandidacy && (
        <div className="candidacy-box candidacy-mine">
          <div className="candidacy-box-title">
            <span className="candidacy-icon">
              <Icon name="flag" size={18} />
            </span>
            <div>
              <strong>
                Sua candidatura: {POSITION_INFO[myCandidacy.position].label}
              </strong>
              <span>
                {myCandidacy.slogan ? `“${myCandidacy.slogan}” · ` : ""}
                {pluralize(myCandidacy.votes, "voto recebido", "votos recebidos")}
              </span>
            </div>
          </div>
          {myCandidacy.votes === 0 ? (
            <form action={withdrawCandidacy}>
              <input type="hidden" name="candidacyId" value={myCandidacy.id} />
              <input type="hidden" name="redirectTo" value={redirectTo} />
              <button type="submit" className="btn btn-ghost btn-sm">
                Retirar candidatura
              </button>
            </form>
          ) : (
            <span className="candidacy-locked">
              <Icon name="lock" size={14} /> Já recebeu votos; não pode ser retirada.
            </span>
          )}
        </div>
      )}

      {!eligible && (
        <div className="election-note">
          <Icon name="lock" size={16} />
          <span>
            {!user ? (
              <>
                Entre com uma conta de {info.rolePlural} para votar e se candidatar.{" "}
                <Link href={`/login?next=${encodeURIComponent(redirectTo)}`} className="text-link">
                  Entrar
                </Link>
              </>
            ) : user.role === "ADMIN" ? (
              "O administrador convoca e encerra a eleição, mas não vota nem se candidata."
            ) : (
              `Somente ${info.rolePlural} com conta ativa podem votar e se candidatar nesta eleição.`
            )}
          </span>
        </div>
      )}

      {rolesWithCandidates.length === 0 ? (
        <div className="empty-position">
          Nenhuma candidatura registrada ainda. Seja o primeiro a se candidatar!
        </div>
      ) : (
        <div className="positions-grid">
          {POSITIONS.map((position) => {
            const posCandidates = candidates.filter((candidate) => candidate.position === position);
            const selected = votesByPosition.get(position);
            return (
              <div className="position-card" key={position}>
                <div className="position-title">
                  <div>
                    <h4>{POSITION_INFO[position].label}</h4>
                    <span className="position-desc">{POSITION_INFO[position].description}</span>
                  </div>
                  <span className="badge tone-neutral">
                    {pluralize(posCandidates.length, "candidato", "candidatos")}
                  </span>
                </div>

                {posCandidates.length === 0 ? (
                  <p className="empty-position">Nenhuma candidatura para este cargo até agora.</p>
                ) : (
                  <>
                    <div className="candidate-list">
                      {posCandidates.map((candidate) => {
                        const isMyVote = selected === candidate.id;
                        return (
                          <div
                            key={candidate.id}
                            className={`candidate-row${isMyVote ? " candidate-voted" : ""}`}
                          >
                            <Avatar name={candidate.name} color={candidate.party_color} size="sm" photoUrl={candidate.photo_url} />
                            <div className="candidate-info">
                              <strong>
                                {candidate.name}
                                {isMyVote && <span className="my-vote-tag">Seu voto</span>}
                              </strong>
                              <span>
                                <PartyTag sigla={candidate.party_sigla} color={candidate.party_color} />
                                {candidate.state ? ` · ${candidate.state}` : ""}
                                {candidate.slogan ? ` · “${candidate.slogan}”` : ""}
                              </span>
                            </div>
                            <div className="candidate-votes">
                              <strong>{candidate.votes}</strong>
                              <span>{candidate.votes === 1 ? "voto" : "votos"}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {eligible && (
                      <form action={voteElection} className="election-vote-form">
                        <input type="hidden" name="electionId" value={election.id} />
                        <input type="hidden" name="position" value={position} />
                        <input type="hidden" name="redirectTo" value={redirectTo} />
                        <label htmlFor={`voto-${election.id}-${position}`} className="vote-label">
                          {selected ? "Você já votou neste cargo. Altere se quiser:" : "Escolha seu candidato:"}
                        </label>
                        <div className="election-vote-controls">
                          <select
                            id={`voto-${election.id}-${position}`}
                            name="candidacyId"
                            className="select select-sm"
                            defaultValue={selected ? String(selected) : ""}
                            required
                          >
                            <option value="" disabled>
                              Selecione um candidato
                            </option>
                            {posCandidates.map((candidate) => (
                              <option key={candidate.id} value={candidate.id}>
                                {candidate.name}
                                {candidate.party_sigla ? ` (${candidate.party_sigla})` : ""}
                              </option>
                            ))}
                          </select>
                          <button type="submit" className="btn btn-primary btn-sm">
                            <Icon name="check" size={15} /> {selected ? "Alterar voto" : "Votar"}
                          </button>
                        </div>
                      </form>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <p className="election-footnote">
        <Icon name="info" size={15} /> O voto é facultativo por cargo. Em cada cargo, vence o candidato
        com mais votos; em caso de empate, prevalece a candidatura registrada primeiro.
      </p>
    </article>
  );
}

async function ClosedElectionCard({ election }: { election: ElectionRow }) {
  const candidates = await listElectionCandidates(election.id);
  const winners = await getElectionWinners(election.id);
  const winnerVotes = new Map<string, number>();
  for (const winner of winners) {
    const candidate = candidates.find(
      (item) => item.position === winner.position && item.user_id === winner.user_id,
    );
    winnerVotes.set(`${winner.position}:${winner.user_id}`, candidate?.votes ?? 0);
  }

  return (
    <article className="card closed-election">
      <div className="closed-election-head">
        <div>
          <div className="proposal-banner-tags">
            <HouseBadge house={election.house} />
            <span className="badge tone-neutral">Encerrada</span>
          </div>
          <h3 className="closed-election-title">{election.title}</h3>
          <div className="election-meta">
            <span>
              <Icon name="calendar" size={15} /> Encerrada em{" "}
              <strong>{election.closed_at ? formatDateTime(election.closed_at) : "data não registrada"}</strong>
            </span>
          </div>
        </div>
      </div>

      <div className="winners-grid">
        {POSITIONS.map((position) => {
          const winner = winners.find((item) => item.position === position);
          if (!winner) {
            return (
              <div className="winner-card vacant" key={position}>
                <span className="mini-label">{POSITION_INFO[position].label}</span>
                <p className="empty-position">Cargo não preenchido nesta eleição.</p>
              </div>
            );
          }
          return (
            <div className="winner-card" key={position}>
              <span className="mini-label">{POSITION_INFO[position].label}</span>
              <div className="mesa-person">
                <Avatar name={winner.name} color={winner.party_color} size="md" photoUrl={winner.photo_url} />
                <div>
                  <strong>{winner.name}</strong>
                  <span>
                    {winner.party_sigla ?? "Sem partido"} ·{" "}
                    {pluralize(winnerVotes.get(`${position}:${winner.user_id}`) ?? 0, "voto", "votos")}
                  </span>
                </div>
              </div>
              <span className="badge tone-success winner-badge">
                <Icon name="check" size={13} /> Eleito(a)
              </span>
            </div>
          );
        })}
      </div>

      <details className="results-details">
        <summary>
          Ver votação completa por cargo <Icon name="chevron-down" size={16} />
        </summary>
        <div className="results-grid">
          {POSITIONS.map((position) => {
            const list = candidates.filter((candidate) => candidate.position === position);
            if (list.length === 0) return null;
            return (
              <div className="result-position" key={position}>
                <h4>{POSITION_INFO[position].label}</h4>
                {list.map((candidate) => {
                  const won = winners.some(
                    (winner) =>
                      winner.position === position && winner.user_id === candidate.user_id,
                  );
                  return (
                    <div className={`result-row${won ? " won" : ""}`} key={candidate.id}>
                      <span className="result-row-name">
                        {candidate.name}
                        {candidate.party_sigla ? ` (${candidate.party_sigla})` : ""}
                      </span>
                      <strong>
                        {pluralize(candidate.votes, "voto", "votos")}
                        {won && <span className="badge tone-success">Eleito(a)</span>}
                      </strong>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </details>
    </article>
  );
}

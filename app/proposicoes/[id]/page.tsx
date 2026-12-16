import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { closeVoting } from "@/app/actions/agenda";
import { castVote, deleteDraft, submitDraft } from "@/app/actions/proposals";
import {
  Avatar,
  CodeBadge,
  HouseBadge,
  PartySeal,
  PartyTag,
  StatusBadge,
} from "@/components/Badges";
import { Icon } from "@/components/Icon";
import { Flash } from "@/components/Notice";
import { getCurrentUser } from "@/lib/auth";
import {
  HOUSE_INFO,
  ROLE_INFO,
  TYPE_INFO,
  VOTE_CHOICES,
  VOTE_INFO,
  houseOf,
  housePlace,
} from "@/lib/constants";
import { getProposal, type ProposalRow } from "@/lib/data";
import { RichInline } from "@/components/RichText";
import { formatDateTime, parsePositiveInt } from "@/lib/format";
import { getTally, isEligibleVoter, isHouseChair } from "@/lib/legislative";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const parsed = parsePositiveInt(id);
  const proposal = parsed ? await getProposal(parsed) : undefined;
  if (!proposal || proposal.status === "RASCUNHO") return { title: "Proposição" };
  return { title: `${proposal.type} ${proposal.number}/${proposal.year} — ${proposal.title}` };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

type TimelineStep = {
  title: string;
  detail: string;
  state: "done" | "current" | "upcoming";
};

function buildTimeline(proposal: ProposalRow): TimelineStep[] {
  const steps: TimelineStep[] = [];
  const originShort = HOUSE_INFO[proposal.origin_house].shortName;
  const currentShort = HOUSE_INFO[proposal.current_house].shortName;
  const activeRound = ["PROTOCOLADO", "EM_PAUTA", "EM_VOTACAO"].includes(proposal.status);
  const inRevision = activeRound && proposal.origin_house !== proposal.current_house;

  steps.push({
    title: "Apresentada",
    detail: `Por ${proposal.author_name} · ${formatDateTime(proposal.created_at)}`,
    state: "done",
  });

  if (proposal.status === "RASCUNHO") {
    steps.push({
      title: "Rascunho em edição",
      detail: "A proposição ainda não foi protocolada.",
      state: "current",
    });
    return steps;
  }

  steps.push({
    title: "Protocolada",
    detail: `${HOUSE_INFO[proposal.origin_house].name} · ${formatDateTime(proposal.created_at)}`,
    state: proposal.status === "PROTOCOLADO" && !inRevision ? "current" : "done",
  });

  if (inRevision) {
    steps.push({
      title: `Aprovada ${housePlace(originShort)}`,
      detail: proposal.voting_closed_at
        ? `Votação encerrada em ${formatDateTime(proposal.voting_closed_at)}. Segue para revisão.`
        : "Aprovada na casa de origem. Segue para revisão.",
      state: "done",
    });
  }

  if (proposal.status === "PROTOCOLADO") {
    steps.push({
      title: inRevision ? `Em revisão ${housePlace(currentShort)}` : "Aguardando inclusão na pauta",
      detail: inRevision
        ? `A matéria aguarda pauta e votação ${housePlace(currentShort)}.`
        : `A Presidência ${houseOf(currentShort)} define a data da sessão.`,
      state: "current",
    });
    steps.push({
      title: "Votação",
      detail: "Aberta pelo Presidente ou Vice-Presidente da casa.",
      state: "upcoming",
    });
    steps.push({
      title: "Resultado",
      detail: "Apuração de quórum e maioria.",
      state: "upcoming",
    });
  } else if (proposal.status === "EM_PAUTA") {
    steps.push({
      title: `Em pauta ${housePlace(currentShort)}`,
      detail: proposal.pauta_at
        ? `Sessão marcada para ${formatDateTime(proposal.pauta_at)}.`
        : "Aguardando definição de data.",
      state: "current",
    });
    steps.push({
      title: "Votação",
      detail: "Aberta pelo Presidente ou Vice-Presidente da casa.",
      state: "upcoming",
    });
    steps.push({
      title: "Resultado",
      detail: "Apuração de quórum e maioria.",
      state: "upcoming",
    });
  } else if (proposal.status === "EM_VOTACAO") {
    steps.push({
      title: `Em pauta ${housePlace(currentShort)}`,
      detail: proposal.pauta_at ? `Sessão de ${formatDateTime(proposal.pauta_at)}.` : "Sessão deliberativa.",
      state: "done",
    });
    steps.push({
      title: `Em votação ${housePlace(currentShort)}`,
      detail: proposal.voting_opened_at
        ? `Aberta desde ${formatDateTime(proposal.voting_opened_at)}.`
        : "Votação aberta.",
      state: "current",
    });
    steps.push({
      title: "Resultado",
      detail: "Apuração de quórum e maioria ao encerrar.",
      state: "upcoming",
    });
  } else if (proposal.status === "REJEITADO") {
    steps.push({
      title: `Rejeitada ${housePlace(currentShort)}`,
      detail: proposal.voting_closed_at
        ? `Votação encerrada em ${formatDateTime(proposal.voting_closed_at)}.`
        : "Rejeitada pelo plenário.",
      state: "done",
    });
    steps.push({
      title: "Arquivada",
      detail: "A matéria não continua a tramitação.",
      state: "done",
    });
  } else {
    // APROVADO ou PROMULGADA
    const approvedBothHouses = proposal.current_house !== proposal.origin_house;
    if (approvedBothHouses) {
      steps.push({
        title: `Aprovada ${housePlace(originShort)}`,
        detail: "Aprovada na casa de origem e enviada para revisão.",
        state: "done",
      });
      steps.push({
        title: `Aprovada ${housePlace(currentShort)} (revisão)`,
        detail: proposal.voting_closed_at
          ? `Votação final encerrada em ${formatDateTime(proposal.voting_closed_at)}.`
          : "Aprovada em votação final.",
        state: "done",
      });
      steps.push({
        title: proposal.status === "PROMULGADA" ? "Promulgada" : "Aprovada nas duas casas",
        detail:
          proposal.status === "PROMULGADA"
            ? "Emenda à Constituição aprovada e promulgada."
            : "Matéria aprovada pela casa de origem e pela casa revisora.",
        state: "done",
      });
    } else if (proposal.status === "PROMULGADA") {
      steps.push({
        title: "Promulgada",
        detail: proposal.voting_closed_at
          ? `Votação final em ${formatDateTime(proposal.voting_closed_at)}. Emenda à Constituição promulgada.`
          : "Emenda à Constituição aprovada e promulgada.",
        state: "done",
      });
    } else {
      steps.push({
        title: "Aprovada",
        detail: proposal.voting_closed_at
          ? `Votação final em ${formatDateTime(proposal.voting_closed_at)}. Matéria aprovada na ${currentShort}.`
          : `Matéria aprovada na ${currentShort}.`,
        state: "done",
      });
    }
  }

  return steps;
}

function Paragraphs({ text }: { text: string }) {
  return (
    <div className="article-text">
      {text.split(/\n{2,}/).map((paragraph, index) => (
        <p key={index}>
          <RichInline text={paragraph} />
        </p>
      ))}
    </div>
  );
}

export default async function ProposalDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id: rawId } = await params;
  const proposalId = parsePositiveInt(rawId);
  if (!proposalId) notFound();

  const proposal = await getProposal(proposalId);
  if (!proposal) notFound();

  const user = await getCurrentUser();
  if (proposal.status === "RASCUNHO" && user?.id !== proposal.author_id) notFound();

  const sp = await searchParams;
  const flashSuccess = first(sp.sucesso);
  const flashError = first(sp.erro);

  const detailPath = `/proposicoes/${proposal.id}`;
  const isDraft = proposal.status === "RASCUNHO";
  const isProtocolado = proposal.status === "PROTOCOLADO";
  const isScheduled = proposal.status === "EM_PAUTA";
  const isVoting = proposal.status === "EM_VOTACAO";
  const isFinal = ["APROVADO", "REJEITADO", "PROMULGADA"].includes(proposal.status);
  const activeRound = ["PROTOCOLADO", "EM_PAUTA", "EM_VOTACAO"].includes(proposal.status);
  const inRevision = activeRound && proposal.current_house !== proposal.origin_house;

  const houseInfo = HOUSE_INFO[proposal.current_house];
  const originInfo = HOUSE_INFO[proposal.origin_house];

  const tally = isDraft ? null : await getTally(proposal.id, proposal.current_house, proposal.type);
  const userVote = user && tally ? tally.votes.find((vote) => vote.user_id === user.id)?.choice ?? null : null;
  const eligible = Boolean(user && isEligibleVoter(user.role, proposal.current_house));
  const canVote = isVoting && eligible;
  const userIsChair = Boolean(user && !isDraft && (await isHouseChair(user.id, proposal.current_house)));
  const voterRolePlural = houseInfo.rolePlural;

  const timeline = buildTimeline(proposal);
  const approvedFinal = proposal.status === "APROVADO" || proposal.status === "PROMULGADA";

  const yesWidth = tally ? (tally.yes / Math.max(tally.voted, 1)) * 100 : 0;
  const noWidth = tally ? (tally.no / Math.max(tally.voted, 1)) * 100 : 0;
  const abstWidth = tally ? (tally.abstencao / Math.max(tally.voted, 1)) * 100 : 0;
  const quorumWidth = tally ? Math.min(100, (tally.voted / Math.max(tally.quorum, 1)) * 100) : 0;

  let emptyVotesText = "A votação ainda não começou.";
  if (isVoting) emptyVotesText = "Nenhum voto registrado até agora. Seja o primeiro a votar.";
  else if (isFinal) emptyVotesText = "Nenhum voto registrado nesta votação.";
  else if (isScheduled) emptyVotesText = "A votação ainda não foi aberta. Os votos aparecerão aqui quando a Presidência abrir a sessão.";

  const approvedBothHouses = proposal.current_house !== proposal.origin_house;

  return (
    <>
      <section className="page-banner proposal-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <Link href="/proposicoes">Proposições</Link>
            <span>/</span>
            <span>
              {proposal.type} {proposal.number}/{proposal.year}
            </span>
          </div>
          <div className="proposal-banner-tags">
            <CodeBadge type={proposal.type} number={proposal.number} year={proposal.year} />
            <StatusBadge status={proposal.status} />
            <HouseBadge house={proposal.current_house} />
            {inRevision && <span className="badge tone-gold">Em revisão</span>}
            {isDraft && <span className="badge tone-neutral">Visível apenas para você</span>}
          </div>
          <h1>{proposal.title}</h1>
          <p className="proposal-banner-summary">
            <RichInline text={proposal.summary} />
          </p>
        </div>
      </section>

      <div className="container page-body">
        <Flash sucesso={flashSuccess} erro={flashError} />

        <div className="detail-grid">
          <div className="stack-lg">
            <article className="card card-pad-lg">
              <div className="card-heading">
                <span className="eyebrow">Teor da matéria</span>
                <h2>Texto da proposição</h2>
              </div>
              <Paragraphs text={proposal.text} />
            </article>

            {proposal.justification && (
              <article className="card card-pad-lg">
                <div className="card-heading">
                  <span className="eyebrow">Motivação</span>
                  <h2>Justificativa</h2>
                </div>
                <Paragraphs text={proposal.justification} />
              </article>
            )}

            <article className="card card-pad-lg">
              <div className="card-heading">
                <span className="eyebrow">Linha do tempo</span>
                <h2>Tramitação</h2>
              </div>
              <ol className="timeline">
                {timeline.map((step, index) => (
                  <li key={index} className={step.state}>
                    <strong>{step.title}</strong>
                    <span>{step.detail}</span>
                  </li>
                ))}
              </ol>
            </article>

            {tally && (
              <article className="card card-pad-lg">
                <div className="card-heading">
                  <span className="eyebrow">Transparência</span>
                  <h2>
                    Votos registrados {housePlace(houseInfo.shortName)}
                    {tally.votes.length > 0 && <span className="count-pill">{tally.votes.length}</span>}
                  </h2>
                </div>

                {tally.votes.length > 0 ? (
                  <div className="vote-list">
                    {tally.votes.map((vote) => (
                      <div key={vote.user_id} className="vote-row">
                        <Avatar name={vote.name} color={vote.party_color} size="sm" photoUrl={vote.photo_url} />
                        <div className="vote-row-info">
                          <strong>{vote.name}</strong>
                          <span>
                            <PartyTag sigla={vote.party_sigla} color={vote.party_color} />
                            {vote.state ? ` · ${vote.state}` : ""}
                          </span>
                        </div>
                        <span className={`vote-choice ${VOTE_INFO[vote.choice].tone}`}>
                          {VOTE_INFO[vote.choice].label}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="empty-text">{emptyVotesText}</p>
                )}

                {!isFinal && tally.missing.length > 0 && (
                  <div className="missing-voters">
                    <h3>
                      Ainda não votaram <span className="count-pill">{tally.missing.length}</span>
                    </h3>
                    <div className="chips">
                      {tally.missing.map((member) => (
                        <span key={member.id} className="name-chip">
                          <span
                            className="party-dot"
                            style={{ backgroundColor: member.party_color || "#8a918c" }}
                            aria-hidden="true"
                          />
                          {member.name}
                          {member.party_sigla ? ` (${member.party_sigla})` : ""}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {isFinal && tally.missing.length > 0 && (
                  <p className="missing-note">
                    Não registraram voto: {tally.missing.map((member) => member.name).join(", ")}.
                  </p>
                )}
              </article>
            )}
          </div>

          <aside className="sticky-side">
            <section className="card vote-panel">
              {isDraft && (
                <>
                  <span className="eyebrow">Rascunho</span>
                  <h2 className="panel-title">Ainda não protocolada</h2>
                  <p className="panel-text">
                    Só você vê este rascunho. Edite, complete e protocole para enviar a matéria à Mesa{" "}
                    {houseOf(houseInfo.shortName)}.
                  </p>
                  <div className="panel-actions">
                    <Link href={`${detailPath}/editar`} className="btn btn-primary btn-block">
                      <Icon name="edit" size={17} /> Editar rascunho
                    </Link>
                    <form action={submitDraft}>
                      <input type="hidden" name="proposalId" value={proposal.id} />
                      <button type="submit" className="btn btn-outline btn-block">
                        Protocolar agora <Icon name="arrow-right" size={16} />
                      </button>
                    </form>
                    <form action={deleteDraft}>
                      <input type="hidden" name="proposalId" value={proposal.id} />
                      <button type="submit" className="btn btn-danger-outline btn-block">
                        Excluir rascunho
                      </button>
                    </form>
                  </div>
                  <p className="panel-footnote">
                    Para protocolar, o título precisa de 8 caracteres, a ementa de 20, o texto de 50 e
                    a justificativa de 10.
                  </p>
                </>
              )}

              {isProtocolado && (
                <>
                  <span className="eyebrow">{inRevision ? "Revisão" : "Aguardando pauta"}</span>
                  <h2 className="panel-title">
                    {inRevision
                      ? `Em revisão ${housePlace(houseInfo.shortName)}`
                      : "Protocolada e pronta para a pauta"}
                  </h2>
                  <p className="panel-text">
                    {inRevision
                      ? `A matéria foi aprovada ${housePlace(originInfo.shortName)} e só avança se for aprovada também nesta casa.`
                      : `A Presidência ${houseOf(houseInfo.shortName)} inclui a matéria na pauta e abre a votação.`}
                  </p>
                  <div className="panel-note">
                    <Icon name="clock" size={16} />
                    <span>
                      {inRevision
                        ? "Nesta fase, votam apenas os parlamentares da casa revisora."
                        : "Você receberá o resultado aqui assim que a votação for encerrada."}
                    </span>
                  </div>
                  <div className="panel-actions">
                    <Link href={`/plenario?casa=${proposal.current_house}`} className="btn btn-primary btn-block">
                      {userIsChair ? "Pautar no plenário" : `Ver plenário ${houseOf(houseInfo.shortName)}`}
                      <Icon name="arrow-right" size={16} />
                    </Link>
                  </div>
                </>
              )}

              {tally && (isScheduled || isVoting || isFinal) && (
                <>
                  <div className="vote-panel-head">
                    <div>
                      <span className="eyebrow">
                        {isVoting ? "Votação em andamento" : isScheduled ? "Item em pauta" : "Resultado final"}
                      </span>
                      <h2 className="panel-title">{houseInfo.name}</h2>
                    </div>
                    <StatusBadge status={proposal.status} />
                  </div>

                  <p className="panel-text">
                    {isVoting
                      ? `Votação aberta${proposal.voting_opened_at ? ` desde ${formatDateTime(proposal.voting_opened_at)}` : ""}. Cada parlamentar registra um voto, que pode ser alterado até o encerramento.`
                      : isScheduled
                        ? proposal.pauta_at
                          ? `Sessão marcada para ${formatDateTime(proposal.pauta_at)}. A votação será aberta pela Presidência.`
                          : "A votação será aberta pela Presidência na próxima sessão."
                        : `Votação encerrada${proposal.voting_closed_at ? ` em ${formatDateTime(proposal.voting_closed_at)}` : ""}.`}
                  </p>

                  <div className="tally-numbers">
                    <div className="tally-box sim">
                      <strong>{tally.yes}</strong>
                      <span>Sim</span>
                    </div>
                    <div className="tally-box nao">
                      <strong>{tally.no}</strong>
                      <span>Não</span>
                    </div>
                    <div className="tally-box abstencao">
                      <strong>{tally.abstencao}</strong>
                      <span>Abstenção</span>
                    </div>
                  </div>

                  <div className="bar" aria-hidden="true">
                    <span className="bar-seg sim" style={{ width: `${yesWidth}%` }} />
                    <span className="bar-seg nao" style={{ width: `${noWidth}%` }} />
                    <span className="bar-seg abstencao" style={{ width: `${abstWidth}%` }} />
                  </div>

                  <div className="quorum-block">
                    <div className="quorum-line">
                      <span>
                        {isVoting
                          ? `Quórum: ${tally.voted} de ${tally.quorum} votos necessários`
                          : `Participaram ${tally.voted} de ${tally.totalMembers} membros`}
                      </span>
                      <strong>
                        {tally.quorumMet
                          ? "Quórum atingido"
                          : isVoting
                            ? `Faltam ${Math.max(tally.quorum - tally.voted, 0)} voto(s)`
                            : "Sem quórum"}
                      </strong>
                    </div>
                    {isVoting && (
                      <div className="progress-track">
                        <div
                          className={`progress-fill${tally.quorumMet ? " complete" : ""}`}
                          style={{ width: `${quorumWidth}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <p className="panel-rule">{tally.ruleText}</p>

                  {isVoting && canVote && (
                    <form action={castVote} className="vote-form">
                      <input type="hidden" name="proposalId" value={proposal.id} />
                      <span className="vote-label">
                        {userVote ? (
                          <>
                            Seu voto atual é <strong>{VOTE_INFO[userVote].label}</strong>. Clique em
                            outra opção para alterar.
                          </>
                        ) : (
                          "Registre seu voto:"
                        )}
                      </span>
                      <div className="vote-actions">
                        {VOTE_CHOICES.map((choice) => (
                          <button
                            key={choice}
                            type="submit"
                            name="choice"
                            value={choice}
                            className={`vote-btn ${VOTE_INFO[choice].tone}${userVote === choice ? " active" : ""}`}
                          >
                            {VOTE_INFO[choice].label}
                            <small>
                              {choice === "SIM" ? "A favor" : choice === "NAO" ? "Contra" : "Não participo"}
                            </small>
                          </button>
                        ))}
                      </div>
                    </form>
                  )}

                  {isVoting && !canVote && (
                    <div className="panel-note">
                      <Icon name="lock" size={16} />
                      <span>
                        {!user ? (
                          <>
                            Entre com uma conta de {voterRolePlural} para votar.{" "}
                            <Link
                              className="text-link"
                              href={`/login?next=${encodeURIComponent(detailPath)}`}
                            >
                              Entrar
                            </Link>
                          </>
                        ) : user.role === "ADMIN" ? (
                          `O administrador não participa das votações. Somente ${voterRolePlural} com conta ativa votam nesta fase.`
                        ) : (
                          `Somente ${voterRolePlural} com conta ativa votam nesta fase.`
                        )}
                      </span>
                    </div>
                  )}

                  {isVoting && userIsChair && (
                    <form action={closeVoting} className="close-vote-form">
                      <input type="hidden" name="proposalId" value={proposal.id} />
                      <input type="hidden" name="redirectTo" value={detailPath} />
                      <button type="submit" className="btn btn-danger btn-block">
                        <Icon name="gavel" size={17} /> Encerrar votação e apurar
                      </button>
                      <span className="field-hint">
                        Ao encerrar, o resultado é definitivo. A matéria avança ou é rejeitada.
                      </span>
                    </form>
                  )}

                  {isScheduled && (
                    <div className="panel-actions">
                      <Link href={`/plenario?casa=${proposal.current_house}`} className="btn btn-primary btn-block">
                        {userIsChair ? "Abrir votação no plenário" : `Ver plenário ${houseOf(houseInfo.shortName)}`}
                        <Icon name="gavel" size={17} />
                      </Link>
                    </div>
                  )}

                  {isFinal && (
                    <div className={`result-banner ${approvedFinal ? "approved" : "rejected"}`}>
                      <span className="result-icon">
                        <Icon name={approvedFinal ? "check" : "x"} size={18} />
                      </span>
                      <div>
                        <strong>
                          {approvedFinal
                            ? proposal.status === "PROMULGADA"
                              ? "Emenda constitucional promulgada"
                              : "Matéria aprovada"
                            : "Matéria rejeitada"}
                        </strong>
                        <span>
                          {approvedFinal
                            ? approvedBothHouses
                              ? "Aprovada pela casa de origem e pela casa revisora."
                              : "Aprovada em votação final."
                            : tally.quorumMet
                              ? "Não alcançou os votos favoráveis necessários."
                              : "A votação terminou sem quórum."}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>

            <article className="card card-pad author-card">
              <span className="eyebrow">Autoria</span>
              <div className="author-card-head">
                <Avatar
                  name={proposal.author_name}
                  color={proposal.party_color}
                  size="lg"
                  photoUrl={proposal.author_photo_url}
                />
                <div>
                  <strong>{proposal.author_name}</strong>
                  <span>
                    {ROLE_INFO[proposal.author_role].label}
                    {proposal.author_state ? ` · ${proposal.author_state}` : ""}
                  </span>
                </div>
              </div>
              <div className="author-party">
                <PartySeal
                  sigla={proposal.party_sigla}
                  color={proposal.party_color}
                  name={proposal.party_name}
                  size="sm"
                />
                <span>{proposal.party_name ?? "Sem partido"}</span>
                {proposal.party_slug && (
                  <Link href={`/partidos/${proposal.party_slug}`} className="text-link">
                    Ver partido
                  </Link>
                )}
              </div>
              {proposal.author_bio && <p className="author-bio">{proposal.author_bio}</p>}
            </article>

            <article className="card card-pad type-note">
              <span className="eyebrow">Tipo de matéria</span>
              <h3>
                {proposal.type} · {TYPE_INFO[proposal.type].label}
              </h3>
              <p>{TYPE_INFO[proposal.type].fullDescription}</p>
              <span className="type-note-house">
                {inRevision
                  ? `Em revisão ${housePlace(houseInfo.name)}.`
                  : `Casa atual: ${houseInfo.name}.`}
              </span>
            </article>
          </aside>
        </div>
      </div>
    </>
  );
}

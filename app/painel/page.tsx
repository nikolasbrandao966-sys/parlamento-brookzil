import type { Metadata } from "next";
import Link from "next/link";
import { changePassword } from "@/app/actions/auth";
import {
  Avatar,
  CodeBadge,
  HouseBadge,
  PartyTag,
  StatusBadge,
} from "@/components/Badges";
import { AvatarForm } from "@/components/AvatarForm";
import { Icon } from "@/components/Icon";
import { Flash } from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import {
  HOUSE_INFO,
  ROLE_INFO,
  VOTE_INFO,
} from "@/lib/constants";
import {
  getHomeStats,
  getPartyById,
  getPendingRequestForUser,
  getUserById,
  getUserVotes,
  listElections,
  listParties,
  listPendingMembershipRequests,
  listPendingUsers,
  listProposalsByAuthor,
} from "@/lib/data";
import {
  firstName,
  formatDate,
  formatDateTime,
  truncate,
} from "@/lib/format";
import { getChairedHouses } from "@/lib/legislative";

export const metadata: Metadata = { title: "Meu painel" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function PainelPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser("/painel");
  const sp = await searchParams;

  const isAdmin = user.role === "ADMIN";
  const me = await getUserById(user.id);
  const party = user.partyId ? await getPartyById(user.partyId) : undefined;
  const allParties = await listParties();
  const ledParties = allParties.filter((item) => item.leader_id === user.id);
  const viceLedParties = allParties.filter((item) => item.vice_leader_id === user.id);
  const leaderRequests = (await listPendingMembershipRequests()).filter(
    (request) => request.target_party_leader_id === user.id,
  );
  const myPending = isAdmin ? undefined : await getPendingRequestForUser(user.id);
  const chairedHouses = await getChairedHouses(user.id);

  const myProposals = isAdmin ? [] : await listProposalsByAuthor(user.id, 30);
  const myVotes = isAdmin ? [] : await getUserVotes(user.id, 8);
  const draftCount = myProposals.filter((proposal) => proposal.status === "RASCUNHO").length;
  const recentProposals = myProposals.slice(0, 8);

  const homeStats = await getHomeStats();
  const pendingAccounts = isAdmin ? await listPendingUsers() : [];
  const openElectionsCount = isAdmin
    ? (await listElections()).filter((election) => election.status === "ABERTA").length
    : 0;

  const house = ROLE_INFO[user.role].house;
  const houseInfo = house ? HOUSE_INFO[house] : null;

  return (
    <>
      <section className="page-banner compact-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <span>Painel</span>
          </div>
          <div className="banner-row">
            <div>
              <h1>Olá, {firstName(user.name)}</h1>
              <p>
                {isAdmin
                  ? "Este é o centro de controle do administrador do Parlamento. Aprove contas, organize partidos e acompanhe as eleições."
                  : `Este é o seu painel de ${ROLE_INFO[user.role].label.toLowerCase()}. Acompanhe seu mandato, suas proposições e seus votos.`}
              </p>
            </div>
            {!isAdmin && (
              <Link href="/proposicoes/nova" className="btn btn-gold btn-lg">
                <Icon name="plus" /> Nova proposição
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="container page-body">
        <Flash sucesso={first(sp.sucesso)} erro={first(sp.erro)} />

        <div className="dash-grid">
          <aside className="stack-md">
            <section className="card profile-card">
              <div className="profile-head">
                <Avatar name={user.name} color={user.partyColor} size="lg" photoUrl={user.photoUrl} />
                <div>
                  <h2>{user.name}</h2>
                  <span>{user.email}</span>
                </div>
              </div>

              <div className="profile-tags">
                <span className="badge tone-gold">{ROLE_INFO[user.role].label}</span>
                <span className="badge tone-success">Conta ativa</span>
              </div>

              <dl className="profile-facts">
                {houseInfo && (
                  <div>
                    <dt>Casa legislativa</dt>
                    <dd>{houseInfo.name}</dd>
                  </div>
                )}
                <div>
                  <dt>Partido</dt>
                  <dd>
                    {party ? (
                      <Link href={`/partidos/${party.slug}`} className="inline-party">
                        <PartyTag sigla={party.sigla} color={party.color} /> {party.name}
                      </Link>
                    ) : (
                      "Sem partido"
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Unidade federativa</dt>
                  <dd>{user.state ?? "—"}</dd>
                </div>
                <div>
                  <dt>Conta aprovada em</dt>
                  <dd>{me?.approved_at ? formatDate(me.approved_at) : "—"}</dd>
                </div>
              </dl>

              {(ledParties.length > 0 || viceLedParties.length > 0) && (
                <div className="profile-leadership">
                  {ledParties.map((item) => (
                    <div key={item.id}>
                      <span className="badge tone-gold">Líder</span>
                      <Link href={`/partidos/${item.slug}`}>{item.name}</Link>
                    </div>
                  ))}
                  {viceLedParties.map((item) => (
                    <div key={item.id}>
                      <span className="badge tone-neutral">Vice-líder</span>
                      <Link href={`/partidos/${item.slug}`}>{item.name}</Link>
                    </div>
                  ))}
                </div>
              )}

              {me?.bio && <p className="profile-bio">{me.bio}</p>}
            </section>

            <section className="card card-pad" id="foto">
              <span className="eyebrow">Perfil</span>
              <h2 className="panel-title">Foto de perfil</h2>
              <p className="panel-text">
                Sua foto aparece no painel, no cabeçalho, nos partidos, nas eleições e nas votações.
              </p>
              <AvatarForm name={user.name} color={user.partyColor} photoUrl={user.photoUrl} />
            </section>

            <section className="card card-pad" id="senha">
              <span className="eyebrow">Segurança</span>
              <h2 className="panel-title">Alterar senha</h2>
              <p className="panel-text">
                Troque a senha padrão de demonstração por uma senha só sua.
              </p>
              <form action={changePassword} className="panel-actions">
                <div className="field">
                  <label htmlFor="current-password">Senha atual</label>
                  <input
                    id="current-password"
                    name="currentPassword"
                    type="password"
                    className="input"
                    autoComplete="current-password"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="new-password">Nova senha</label>
                  <input
                    id="new-password"
                    name="newPassword"
                    type="password"
                    className="input"
                    autoComplete="new-password"
                    minLength={6}
                    placeholder="Mínimo de 6 caracteres"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="confirm-password">Confirmar nova senha</label>
                  <input
                    id="confirm-password"
                    name="confirmPassword"
                    type="password"
                    className="input"
                    autoComplete="new-password"
                    minLength={6}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-outline btn-block">
                  Salvar nova senha
                </button>
              </form>
            </section>
          </aside>

          <div className="stack-lg">
            {isAdmin ? (
              <>
                <div className="dash-stats">
                  <Link href="/admin" className="card card-hover dash-stat">
                    <span className="dash-stat-icon">
                      <Icon name="shield" size={20} />
                    </span>
                    <strong>{pendingAccounts.length}</strong>
                    <span>Contas pendentes</span>
                    <small>Clique para revisar aprovações</small>
                  </Link>
                  <Link href="/admin" className="card card-hover dash-stat">
                    <span className="dash-stat-icon">
                      <Icon name="users" size={20} />
                    </span>
                    <strong>{homeStats.activeParliamentarians}</strong>
                    <span>Parlamentares ativos</span>
                    <small>
                      {homeStats.deputies} federais · {homeStats.senators} senadores ·{" "}
                      {homeStats.stateDeputies} estaduais
                    </small>
                  </Link>
                  <Link href="/admin/partidos" className="card card-hover dash-stat">
                    <span className="dash-stat-icon">
                      <Icon name="flag" size={20} />
                    </span>
                    <strong>{allParties.length}</strong>
                    <span>Partidos registrados</span>
                    <small>Líderes, filiados e solicitações</small>
                  </Link>
                  <Link href="/eleicoes" className="card card-hover dash-stat">
                    <span className="dash-stat-icon">
                      <Icon name="ballot" size={20} />
                    </span>
                    <strong>{openElectionsCount}</strong>
                    <span>Eleições abertas</span>
                    <small>{homeStats.openVotes} votação(ões) em andamento</small>
                  </Link>
                </div>

                <section className="card card-pad-lg">
                  <div className="section-head compact section-head-inside">
                    <div>
                      <span className="eyebrow">Aprovações</span>
                      <h2 className="section-title-sm">
                        Contas aguardando aprovação{" "}
                        {pendingAccounts.length > 0 && (
                          <span className="count-pill">{pendingAccounts.length}</span>
                        )}
                      </h2>
                    </div>
                    <Link href="/admin" className="btn btn-outline btn-sm">
                      Abrir área admin <Icon name="arrow-right" size={15} />
                    </Link>
                  </div>

                  {pendingAccounts.length === 0 ? (
                    <p className="empty-text">
                      Nenhuma conta pendente. Todas as solicitações já foram analisadas.
                    </p>
                  ) : (
                    <div className="mini-user-list">
                      {pendingAccounts.slice(0, 4).map((pending) => (
                        <div key={pending.id} className="mini-user-row">
                          <Avatar
                            name={pending.name}
                            color={pending.requested_party_color ?? "#1f6b4a"}
                            size="sm"
                            photoUrl={pending.photo_url}
                          />
                          <div>
                            <strong>{pending.name}</strong>
                            <span>
                              {ROLE_INFO[pending.role].label}
                              {pending.state ? ` · ${pending.state}` : ""} · Partido solicitado:{" "}
                              {pending.requested_party_sigla ?? "sem partido"}
                            </span>
                          </div>
                          <span className="badge tone-warning">Pendente</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="card card-pad-lg">
                  <div className="card-heading">
                    <span className="eyebrow">Visão geral</span>
                    <h2>O Parlamento em números</h2>
                  </div>
                  <div className="admin-overview">
                    <div>
                      <strong>{homeStats.proposals}</strong>
                      <span>Proposições protocoladas</span>
                    </div>
                    <div>
                      <strong>{homeStats.openVotes}</strong>
                      <span>Votações abertas</span>
                    </div>
                    <div>
                      <strong>{homeStats.openElections}</strong>
                      <span>Eleições em andamento</span>
                    </div>
                    <div>
                      <strong>{allParties.length}</strong>
                      <span>Partidos políticos</span>
                    </div>
                  </div>
                  <p className="panel-footnote">
                    As contas parlamentares de demonstração usam a senha inicial <code>demo1234</code>.
                    Peça aos participantes que alterem a senha no painel após entrar.
                  </p>
                </section>
              </>
            ) : (
              <>
                <div className="dash-stats">
                  <div className="card dash-stat">
                    <span className="dash-stat-icon">
                      <Icon name="file" size={20} />
                    </span>
                    <strong>{myProposals.length}</strong>
                    <span>Minhas proposições</span>
                    <small>
                      {draftCount > 0
                        ? `${draftCount} rascunho(s) em edição`
                        : "Nenhum rascunho em edição"}
                    </small>
                  </div>
                  <div className="card dash-stat">
                    <span className="dash-stat-icon">
                      <Icon name="ballot" size={20} />
                    </span>
                    <strong>{myVotes.length}</strong>
                    <span>Votos recentes</span>
                    <small>Últimos registros nominais</small>
                  </div>
                  <div className="card dash-stat">
                    <span className="dash-stat-icon">
                      <Icon name="flag" size={20} />
                    </span>
                    <strong className="dash-stat-text">{party?.sigla ?? "Sem partido"}</strong>
                    <span>Seu partido</span>
                    <small>
                      {ledParties.length > 0
                        ? "Você é líder desta agremiação"
                        : viceLedParties.length > 0
                          ? "Você é vice-líder desta agremiação"
                          : party?.name ?? "Você pode solicitar filiação"}
                    </small>
                  </div>
                  {house && houseInfo && (
                    <Link href={`/plenario?casa=${house}`} className="card card-hover dash-stat">
                      <span className="dash-stat-icon">
                        <Icon name="gavel" size={20} />
                      </span>
                      <strong className="dash-stat-text">{houseInfo.shortName}</strong>
                      <span>Sua casa legislativa</span>
                      <small>{houseHint(house)}</small>
                    </Link>
                  )}
                </div>

                {chairedHouses.length > 0 && (
                  <div className="dash-callout">
                    <span className="dash-callout-icon">
                      <Icon name="gavel" size={20} />
                    </span>
                    <div>
                      <strong>
                        Você preside {chairedHouses.map((item) => HOUSE_INFO[item].shortName).join(" e ")}.
                      </strong>
                      <span>
                        A Presidência inclui projetos na pauta, abre votações e encerra a votação para
                        apurar o resultado.
                      </span>
                    </div>
                    <Link href={`/plenario?casa=${chairedHouses[0]}`} className="btn btn-primary btn-sm">
                      Abrir plenário <Icon name="arrow-right" size={15} />
                    </Link>
                  </div>
                )}

                {leaderRequests.length > 0 && (
                  <div className="dash-callout dash-callout-gold">
                    <span className="dash-callout-icon">
                      <Icon name="users" size={20} />
                    </span>
                    <div>
                      <strong>
                        {leaderRequests.length} solicitação(ões) de filiação aguardam sua decisão.
                      </strong>
                      <span>
                        Como líder de partido, você aprova ou rejeita pedidos de novos filiados e de
                        troca de legenda.
                      </span>
                    </div>
                    <Link
                      href={`/partidos/${leaderRequests[0].target_party_slug}`}
                      className="btn btn-primary btn-sm"
                    >
                      Revisar pedidos <Icon name="arrow-right" size={15} />
                    </Link>
                  </div>
                )}

                {myPending && (
                  <div className="dash-callout">
                    <span className="dash-callout-icon">
                      <Icon name="clock" size={20} />
                    </span>
                    <div>
                      <strong>
                        Sua solicitação de filiação ao {myPending.target_party_sigla} está em análise.
                      </strong>
                      <span>
                        Enviada em {formatDateTime(myPending.created_at)}. O líder do partido decide se
                        aprova a filiação.
                      </span>
                    </div>
                    <Link href={`/partidos/${myPending.target_party_slug}`} className="btn btn-outline btn-sm">
                      Ver partido
                    </Link>
                  </div>
                )}

                <section className="card card-pad-lg">
                  <div className="section-head compact section-head-inside">
                    <div>
                      <span className="eyebrow">Produção legislativa</span>
                      <h2 className="section-title-sm">
                        Minhas proposições{" "}
                        {myProposals.length > 0 && (
                          <span className="count-pill">{myProposals.length}</span>
                        )}
                      </h2>
                    </div>
                    <Link href="/proposicoes/nova" className="btn btn-outline btn-sm">
                      <Icon name="plus" size={15} /> Nova proposição
                    </Link>
                  </div>

                  {recentProposals.length === 0 ? (
                    <div className="empty-inline">
                      <p>
                        Você ainda não apresentou proposições. Comece um projeto de lei, uma PEC ou um
                        requerimento para o seu mandato.
                      </p>
                      <Link href="/proposicoes/nova" className="btn btn-primary btn-sm">
                        Apresentar minha primeira proposição
                      </Link>
                    </div>
                  ) : (
                    <div className="my-proposal-list">
                      {recentProposals.map((proposal) => (
                        <div key={proposal.id} className="my-proposal-row">
                          <div className="my-proposal-main">
                            <div className="agenda-row-top">
                              <CodeBadge
                                type={proposal.type}
                                number={proposal.number}
                                year={proposal.year}
                              />
                              <StatusBadge status={proposal.status} />
                              <HouseBadge house={proposal.current_house} />
                            </div>
                            <Link href={`/proposicoes/${proposal.id}`} className="my-proposal-title">
                              {truncate(proposal.title, 100)}
                            </Link>
                            <span className="my-proposal-meta">
                              Atualizada em {formatDate(proposal.updated_at)}
                            </span>
                          </div>
                          <div className="my-proposal-actions">
                            {proposal.status === "RASCUNHO" && (
                              <Link
                                href={`/proposicoes/${proposal.id}/editar`}
                                className="btn btn-outline btn-sm"
                              >
                                <Icon name="edit" size={15} /> Editar
                              </Link>
                            )}
                            <Link href={`/proposicoes/${proposal.id}`} className="btn btn-ghost btn-sm">
                              Abrir <Icon name="arrow-right" size={15} />
                            </Link>
                          </div>
                        </div>
                      ))}
                      {myProposals.length > recentProposals.length && (
                        <p className="panel-footnote">
                          Mostrando as {recentProposals.length} proposições mais recentes de{" "}
                          {myProposals.length}.
                        </p>
                      )}
                    </div>
                  )}
                </section>

                <section className="card card-pad-lg">
                  <div className="card-heading">
                    <span className="eyebrow">Histórico</span>
                    <h2>Meus votos recentes</h2>
                  </div>
                  {myVotes.length === 0 ? (
                    <p className="empty-text">
                      Você ainda não registrou votos. Quando uma votação estiver aberta na sua casa,
                      vote pela página da proposição.
                    </p>
                  ) : (
                    <div className="my-vote-list">
                      {myVotes.map((vote) => (
                        <Link
                          key={`${vote.proposal_id}-${vote.updated_at}`}
                          href={`/proposicoes/${vote.proposal_id}`}
                          className="my-vote-row"
                        >
                          <span className="proposal-code">
                            {vote.type} {vote.number}/{vote.year}
                          </span>
                          <strong>{truncate(vote.title, 80)}</strong>
                          <span className="my-vote-meta">{formatDate(vote.updated_at)}</span>
                          <span className={`vote-choice ${VOTE_INFO[vote.choice].tone}`}>
                            {VOTE_INFO[vote.choice].label}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>

                {leaderRequests.length > 0 && (
                  <section className="card card-pad-lg">
                    <div className="card-heading">
                      <span className="eyebrow">Liderança partidária</span>
                      <h2>
                        Solicitações de filiação{" "}
                        <span className="count-pill">{leaderRequests.length}</span>
                      </h2>
                    </div>
                    <div className="request-list">
                      {leaderRequests.map((request) => (
                        <article key={request.id} className="request-card">
                          <div className="request-head">
                            <Avatar
                              name={request.user_name}
                              color={request.target_party_color}
                              size="sm"
                              photoUrl={request.user_photo_url}
                            />
                            <div>
                              <strong>{request.user_name}</strong>
                              <span>
                                {ROLE_INFO[request.user_role].label}
                                {request.user_state ? ` · ${request.user_state}` : ""}
                              </span>
                            </div>
                          </div>
                          <div className="request-switch">
                            {request.current_party_sigla ? (
                              <>
                                <PartyTag
                                  sigla={request.current_party_sigla}
                                  color={request.current_party_color}
                                />{" "}
                                <Icon name="arrow-right" size={13} />{" "}
                              </>
                            ) : (
                              <span className="muted">Sem partido</span>
                            )}{" "}
                            <PartyTag
                              sigla={request.target_party_sigla}
                              color={request.target_party_color}
                            />
                          </div>
                          {request.message && (
                            <blockquote className="membership-message">
                              “{request.message}”
                            </blockquote>
                          )}
                          <Link
                            href={`/partidos/${request.target_party_slug}`}
                            className="btn btn-primary btn-sm"
                          >
                            Decidir no partido <Icon name="arrow-right" size={15} />
                          </Link>
                        </article>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function houseHint(house: "CAMARA" | "SENADO" | "ASSEMBLEIA"): string {
  if (house === "CAMARA") return "Pauta, votos e Mesa Diretora";
  if (house === "SENADO") return "Revisão das leis e Mesa Diretora";
  return "Matérias estaduais em turno único";
}

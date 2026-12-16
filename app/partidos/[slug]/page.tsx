import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  cancelMembershipRequest,
  decideMembership,
  requestMembership,
  updatePartyProfile,
} from "@/app/actions/parties";
import { Avatar, PartySeal, PartyTag, RoleTag } from "@/components/Badges";
import { PartyPhotoForm } from "@/components/PartyPhotoForm";
import { Icon } from "@/components/Icon";
import { Flash } from "@/components/Notice";
import { getCurrentUser } from "@/lib/auth";
import {
  HOUSE_INFO,
  PARLIAMENTARY_ROLES,
  ROLE_INFO,
  type ParliamentaryRole,
} from "@/lib/constants";
import {
  getPartyBySlug,
  getPartyMembers,
  getPendingRequestForUser,
  listPendingMembershipRequests,
  listProposalsByParty,
} from "@/lib/data";
import { formatDate, formatDateTime, pluralize, truncate } from "@/lib/format";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const party = await getPartyBySlug(slug);
  return { title: party ? `${party.name} (${party.sigla})` : "Partido" };
}

export default async function PartyDetailPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const party = await getPartyBySlug(slug);
  if (!party) notFound();

  const sp = await searchParams;
  const user = await getCurrentUser();
  const members = await getPartyMembers(party.id);
  const pendingRequests = await listPendingMembershipRequests(party.id);
  const userPending = user ? await getPendingRequestForUser(user.id) : undefined;
  const proposals = await listProposalsByParty(party.id, 6);

  const isLeader = Boolean(user && user.id === party.leader_id);
  const canManage = Boolean(user && (isLeader || user.role === "ADMIN"));
  const isMember = Boolean(user && user.partyId === party.id);
  const isAdmin = user?.role === "ADMIN";
  const pagePath = `/partidos/${party.slug}`;

  const roleGroups = PARLIAMENTARY_ROLES.map((role) => ({
    role: role as ParliamentaryRole,
    house: HOUSE_INFO[ROLE_INFO[role].house ?? "CAMARA"].shortName,
    members: members.filter((member) => member.role === role),
  })).filter((group) => group.members.length > 0);

  const viceOptions = members.filter((member) => member.id !== party.leader_id);

  return (
    <>
      <section
        className="page-banner party-banner"
        style={{
          background: `linear-gradient(115deg, #081826 0%, #0e2a40 46%, ${party.color} 155%)`,
        }}
      >
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <Link href="/partidos">Partidos</Link>
            <span>/</span>
            <span>{party.sigla}</span>
          </div>
          <div className="party-hero-row">
            <PartySeal sigla={party.sigla} color={party.color} name={party.name} size="lg" photoUrl={party.photo_url} />
            <div>
              <div className="proposal-banner-tags">
                <span className="badge code-badge">
                  {party.sigla} · {party.number}
                </span>
                <span className="badge tone-gold">Partido político</span>
                <span className="badge tone-neutral">{party.ideology}</span>
              </div>
              <h1>{party.name}</h1>
              <p>{party.description}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="container page-body">
        <Flash sucesso={first(sp.sucesso)} erro={first(sp.erro)} />

        <div className="party-page-grid">
          <div className="stack-lg">
            <section className="card card-pad-lg">
              <div className="card-heading">
                <span className="eyebrow">Liderança</span>
                <h2>Quem comanda o partido</h2>
              </div>
              <div className="leaders-grid">
                <div className="leader-card">
                  <div className="leader-card-top">
                    {party.leader_name ? (
                      <>
                        <Avatar
                          name={party.leader_name}
                          color={party.color}
                          size="lg"
                          photoUrl={party.leader_photo_url}
                        />
                        <div>
                          <span className="badge tone-gold">Líder</span>
                          <h3>{party.leader_name}</h3>
                          <span className="leader-role">
                            {party.leader_role ? ROLE_INFO[party.leader_role].label : "Parlamentar"}
                            {party.leader_state ? ` · ${party.leader_state}` : ""}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div>
                        <span className="badge tone-neutral">Liderança vaga</span>
                        <h3>Sem líder definido</h3>
                        <span className="leader-role">
                          O administrador ainda não indicou um líder para este partido.
                        </span>
                      </div>
                    )}
                  </div>
                  {party.leader_bio && <p className="leader-bio">{party.leader_bio}</p>}
                  <p className="leader-duty">
                    <Icon name="gavel" size={15} /> Representa o partido, decide solicitações de
                    filiação e pode editar o perfil da agremiação.
                  </p>
                </div>

                <div className="leader-card leader-card-vice">
                  <div className="leader-card-top">
                    {party.vice_leader_name ? (
                      <>
                        <Avatar
                          name={party.vice_leader_name}
                          color={party.color}
                          size="lg"
                          photoUrl={party.vice_leader_photo_url}
                        />
                        <div>
                          <span className="badge tone-neutral">Vice-líder</span>
                          <h3>{party.vice_leader_name}</h3>
                          <span className="leader-role">
                            {party.vice_leader_role ? ROLE_INFO[party.vice_leader_role].label : "Parlamentar"}
                            {party.vice_leader_state ? ` · ${party.vice_leader_state}` : ""}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div>
                        <span className="badge tone-neutral">Vice-liderança</span>
                        <h3>Cargo vago</h3>
                        <span className="leader-role">
                          O líder do partido pode indicar um vice entre os filiados.
                        </span>
                      </div>
                    )}
                  </div>
                  <p className="leader-duty">
                    <Icon name="users" size={15} /> Auxilia o líder na articulação política e na
                    organização da bancada.
                  </p>
                </div>
              </div>
            </section>

            <section className="card card-pad-lg">
              <div className="card-heading">
                <span className="eyebrow">Bancada</span>
                <h2>
                  Filiados <span className="count-pill">{members.length}</span>
                </h2>
              </div>

              {roleGroups.length === 0 ? (
                <div className="empty-inline">
                  <p>Este partido ainda não tem parlamentares filiados com conta ativa.</p>
                </div>
              ) : (
                <div className="member-groups">
                  {roleGroups.map((group) => (
                    <div key={group.role} className="member-group">
                      <div className="member-group-head">
                        <h3>{ROLE_INFO[group.role].label}</h3>
                        <span className="badge tone-neutral">
                          {pluralize(group.members.length, "filiado", "filiados")} · {group.house}
                        </span>
                      </div>
                      <div className="member-grid">
                        {group.members.map((member) => (
                          <article key={member.id} className="member-card">
                            <Avatar name={member.name} color={party.color} size="md" photoUrl={member.photo_url} />
                            <div className="member-info">
                              <strong>
                                {member.name}
                                {member.id === party.leader_id && (
                                  <span className="badge tone-gold">Líder</span>
                                )}
                                {member.id === party.vice_leader_id && (
                                  <span className="badge tone-neutral">Vice-líder</span>
                                )}
                              </strong>
                              <RoleTag role={member.role} state={member.state} />
                              {member.bio && <p>{truncate(member.bio, 120)}</p>}
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="card card-pad-lg">
              <div className="card-heading">
                <span className="eyebrow">Produção legislativa</span>
                <h2>Proposições do partido</h2>
              </div>
              {proposals.length === 0 ? (
                <p className="empty-text">
                  Os filiados deste partido ainda não protocolaram proposições.
                </p>
              ) : (
                <div className="party-proposals">
                  {proposals.map((proposal) => (
                    <Link
                      key={proposal.id}
                      href={`/proposicoes/${proposal.id}`}
                      className="party-proposal-row"
                    >
                      <span className="proposal-code">
                        {proposal.type} {proposal.number}/{proposal.year}
                      </span>
                      <strong>{truncate(proposal.title, 92)}</strong>
                      <span className="party-proposal-meta">
                        {proposal.author_name} · {formatDate(proposal.created_at)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="sticky-side">
            <section className="card card-pad">
              <span className="eyebrow">Filiação</span>
              <h2 className="panel-title">Sua relação com o {party.sigla}</h2>

              {!user ? (
                <>
                  <p className="panel-text">
                    Entre com sua conta parlamentar para se filiar ao {party.sigla} ou pedir troca de
                    partido.
                  </p>
                  <div className="panel-actions">
                    <Link
                      href={`/login?next=${encodeURIComponent(pagePath)}`}
                      className="btn btn-primary btn-block"
                    >
                      Entrar <Icon name="arrow-right" size={16} />
                    </Link>
                    <Link href="/registro" className="btn btn-outline btn-block">
                      Criar conta parlamentar
                    </Link>
                  </div>
                </>
              ) : isAdmin ? (
                <p className="panel-text">
                  Contas administrativas não se filiam a partidos. Como administrador, você pode
                  editar este partido na área de gerenciamento.
                </p>
              ) : isMember ? (
                <>
                  <div className="membership-status">
                    <span className="status-icon success">
                      <Icon name="check" size={17} />
                    </span>
                    <div>
                      <strong>Você é filiado(a) ao {party.sigla}</strong>
                      <span>
                        {isLeader
                          ? "Você é o líder deste partido."
                          : party.vice_leader_id === user.id
                            ? "Você é vice-líder deste partido."
                            : "Sua filiação está ativa."}
                      </span>
                    </div>
                  </div>
                  <p className="panel-footnote">
                    Para mudar de legenda, visite a página de outro partido e envie uma solicitação.
                    Se você lidera ou vice-lidera esta agremiação, o cargo fica vago ao sair.
                  </p>
                </>
              ) : userPending && userPending.party_id === party.id ? (
                <>
                  <div className="membership-status">
                    <span className="status-icon warning">
                      <Icon name="clock" size={17} />
                    </span>
                    <div>
                      <strong>Solicitação enviada</strong>
                      <span>
                        Pedido de filiação ao {party.sigla} em {formatDateTime(userPending.created_at)}.
                        Aguarde a decisão do líder do partido.
                      </span>
                    </div>
                  </div>
                  {userPending.message && (
                    <blockquote className="membership-message">“{userPending.message}”</blockquote>
                  )}
                  <form action={cancelMembershipRequest}>
                    <input type="hidden" name="requestId" value={userPending.id} />
                    <input type="hidden" name="redirectTo" value={pagePath} />
                    <button type="submit" className="btn btn-outline btn-block">
                      Cancelar solicitação
                    </button>
                  </form>
                </>
              ) : userPending ? (
                <>
                  <div className="membership-status">
                    <span className="status-icon warning">
                      <Icon name="clock" size={17} />
                    </span>
                    <div>
                      <strong>Você já tem uma solicitação pendente</strong>
                      <span>
                        Pedido em análise pelo {userPending.target_party_name}. Cancele-o antes de
                        solicitar filiação ao {party.sigla}.
                      </span>
                    </div>
                  </div>
                  <div className="panel-actions">
                    <Link href={`/partidos/${userPending.target_party_slug}`} className="btn btn-outline btn-block">
                      Ver {userPending.target_party_sigla}
                    </Link>
                    <form action={cancelMembershipRequest}>
                      <input type="hidden" name="requestId" value={userPending.id} />
                      <input type="hidden" name="redirectTo" value={pagePath} />
                      <button type="submit" className="btn btn-ghost btn-block">
                        Cancelar pedido ao {userPending.target_party_sigla}
                      </button>
                    </form>
                  </div>
                </>
              ) : (
                <>
                  <p className="panel-text">
                    {user.partyId
                      ? `Você é filiado(a) atualmente${user.partySigla ? ` ao ${user.partySigla}` : ""}. Envie uma solicitação para trocar de legenda.`
                      : "Você ainda não tem partido. Envie uma solicitação de filiação ao líder."}
                  </p>
                  <form action={requestMembership} className="panel-actions">
                    <input type="hidden" name="partyId" value={party.id} />
                    <input type="hidden" name="redirectTo" value={pagePath} />
                    <div className="field">
                      <label htmlFor="membership-message">Mensagem ao líder (opcional)</label>
                      <textarea
                        id="membership-message"
                        name="message"
                        className="textarea textarea-short"
                        rows={3}
                        maxLength={400}
                        placeholder="Conte por que você quer se filiar ou trocar de partido."
                      />
                    </div>
                    <button type="submit" className="btn btn-primary btn-block">
                      <Icon name="flag" size={16} />{" "}
                      {user.partyId ? "Solicitar troca de partido" : "Solicitar filiação"}
                    </button>
                  </form>
                  {user.partyId && (
                    <p className="panel-footnote">
                      Se você lidera ou vice-lidera sua agremiação atual, o cargo ficará vago se a
                      troca for aprovada.
                    </p>
                  )}
                </>
              )}
            </section>

            {canManage && (
              <section className="card card-pad">
                <span className="eyebrow">Liderança</span>
                <h2 className="panel-title">Gerenciar partido</h2>
                <details className="manage-party">
                  <summary>
                    Editar perfil e vice-liderança <Icon name="chevron-down" size={16} />
                  </summary>
                  <form action={updatePartyProfile} className="panel-actions">
                    <input type="hidden" name="partyId" value={party.id} />
                    <div className="field">
                      <label htmlFor="party-ideology">Ideologia</label>
                      <input
                        id="party-ideology"
                        name="ideology"
                        type="text"
                        className="input"
                        maxLength={90}
                        minLength={2}
                        required
                        defaultValue={party.ideology}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="party-color">Cor do partido</label>
                      <div className="color-field">
                        <input
                          id="party-color"
                          name="color"
                          type="color"
                          className="color-input"
                          defaultValue={party.color}
                          required
                        />
                        <span className="field-hint">Usada no selo, nos cards e nos gráficos.</span>
                      </div>
                    </div>
                    <div className="field">
                      <label htmlFor="party-vice">Vice-líder</label>
                      <select
                        id="party-vice"
                        name="viceLeaderId"
                        className="select"
                        defaultValue={party.vice_leader_id ?? ""}
                      >
                        <option value="">Sem vice-líder</option>
                        {viceOptions.map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.name} · {ROLE_INFO[member.role].shortLabel}
                            {member.state ? `-${member.state}` : ""}
                          </option>
                        ))}
                      </select>
                      <span className="field-hint">O vice-líder precisa ser filiado ativo deste partido.</span>
                    </div>
                    <div className="field">
                      <label htmlFor="party-description">Descrição</label>
                      <textarea
                        id="party-description"
                        name="description"
                        className="textarea textarea-short"
                        rows={4}
                        minLength={10}
                        maxLength={900}
                        required
                        defaultValue={party.description}
                      />
                    </div>
                    <div className="field">
                      <label>Foto do partido</label>
                      <PartyPhotoForm
                        sigla={party.sigla}
                        color={party.color}
                        name={party.name}
                        photoUrl={party.photo_url}
                        hasExisting={Boolean(party.photo_url)}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary btn-block">
                      Salvar alterações
                    </button>
                  </form>
                </details>
                {isAdmin && (
                  <Link href="/admin/partidos" className="btn btn-outline btn-block manage-admin-link">
                    <Icon name="edit" size={16} /> Editar nome, sigla, número ou líder
                  </Link>
                )}
              </section>
            )}

            {canManage && (
              <section className="card card-pad">
                <span className="eyebrow">Filiações</span>
                <h2 className="panel-title">
                  Solicitações pendentes{" "}
                  {pendingRequests.length > 0 && (
                    <span className="count-pill">{pendingRequests.length}</span>
                  )}
                </h2>
                {pendingRequests.length === 0 ? (
                  <p className="panel-text">Nenhuma solicitação de filiação pendente no momento.</p>
                ) : (
                  <div className="request-list">
                    {pendingRequests.map((request) => (
                      <article key={request.id} className="request-card">
                        <div className="request-head">
                          <Avatar name={request.user_name} color={party.color} size="sm" photoUrl={request.user_photo_url} />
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
                          <PartyTag sigla={request.target_party_sigla} color={request.target_party_color} />
                          <span className="request-date">{formatDate(request.created_at)}</span>
                        </div>
                        {request.message && (
                          <blockquote className="membership-message">“{request.message}”</blockquote>
                        )}
                        <div className="request-actions">
                          <form action={decideMembership}>
                            <input type="hidden" name="requestId" value={request.id} />
                            <input type="hidden" name="decision" value="APROVAR" />
                            <input type="hidden" name="redirectTo" value={pagePath} />
                            <button type="submit" className="btn btn-success btn-sm">
                              <Icon name="check" size={15} /> Aprovar
                            </button>
                          </form>
                          <form action={decideMembership}>
                            <input type="hidden" name="requestId" value={request.id} />
                            <input type="hidden" name="decision" value="REJEITAR" />
                            <input type="hidden" name="redirectTo" value={pagePath} />
                            <button type="submit" className="btn btn-danger-outline btn-sm">
                              <Icon name="x" size={15} /> Rejeitar
                            </button>
                          </form>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}

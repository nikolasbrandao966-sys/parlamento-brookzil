import type { Metadata } from "next";
import Link from "next/link";
import { createParty, updateParty } from "@/app/actions/admin";
import { decideMembership } from "@/app/actions/parties";
import { AdminNav } from "@/components/AdminNav";
import { Avatar, PartySeal, PartyTag } from "@/components/Badges";
import { PartyPhotoForm } from "@/components/PartyPhotoForm";
import { Icon } from "@/components/Icon";
import { Flash } from "@/components/Notice";
import { requireAdmin } from "@/lib/auth";
import { ROLE_INFO } from "@/lib/constants";
import {
  getPartyById,
  listActiveParliamentarians,
  listParties,
  listPendingMembershipRequests,
  type ParliamentarianOption,
} from "@/lib/data";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Admin · Partidos e filiações" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function leaderOptionLabel(person: ParliamentarianOption): string {
  const base = `${person.name} · ${ROLE_INFO[person.role].shortLabel}${person.state ? `-${person.state}` : ""} · ${person.party_sigla ?? "sem partido"}`;
  return person.leads_party_sigla ? `${base} (lidera ${person.leads_party_sigla})` : base;
}

export default async function AdminPartiesPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;

  const parties = await listParties();
  const parliamentarians = await listActiveParliamentarians();
  const pendingRequests = await listPendingMembershipRequests();
  const redirectTo = "/admin/partidos";

  return (
    <>
      <section className="page-banner compact-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <Link href="/admin">Admin</Link>
            <span>/</span>
            <span>Partidos</span>
          </div>
          <div className="banner-row">
            <div>
              <h1>Partidos e filiações</h1>
              <p>
                Crie agremiações, defina líderes, atualize a identidade visual e decida pedidos de
                filiação ou troca de legenda.
              </p>
            </div>
            <Link href="/admin" className="btn btn-gold">
              <Icon name="shield" size={17} /> Voltar para contas
            </Link>
          </div>
        </div>
      </section>

      <div className="container page-body">
        <Flash sucesso={first(sp.sucesso)} erro={first(sp.erro)} />
        <AdminNav active="partidos" />

        <div className="admin-party-grid">
          <form action={createParty} className="card card-pad-lg party-form">
            <div className="card-heading">
              <span className="eyebrow">Novo partido</span>
              <h2>Criar agremiação</h2>
            </div>
            <p className="panel-text">
              Defina sigla, número, cor e identidade. O líder pode ser indicado agora ou depois; ao
              definir um líder, ele é automaticamente filiado ao partido e deixa qualquer liderança
              anterior.
            </p>

            <div className="form-grid">
              <div className="field">
                <label htmlFor="new-sigla">Sigla *</label>
                <input
                  id="new-sigla"
                  name="sigla"
                  type="text"
                  className="input"
                  placeholder="Ex.: PRB"
                  minLength={2}
                  maxLength={10}
                  pattern="[A-Za-z0-9]{2,10}"
                  title="Use de 2 a 10 letras ou números, sem espaços."
                  autoCapitalize="characters"
                  required
                />
                <span className="field-hint">2 a 10 letras ou números, sem espaços.</span>
              </div>
              <div className="field">
                <label htmlFor="new-number">Número *</label>
                <input
                  id="new-number"
                  name="number"
                  type="number"
                  className="input"
                  min={1}
                  max={99}
                  placeholder="Ex.: 33"
                  required
                />
                <span className="field-hint">Inteiro único entre 1 e 99.</span>
              </div>
              <div className="field span-2">
                <label htmlFor="new-name">Nome do partido *</label>
                <input
                  id="new-name"
                  name="name"
                  type="text"
                  className="input"
                  placeholder="Ex.: Partido Republicano Brookziliense"
                  minLength={3}
                  maxLength={80}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="new-color">Cor do partido *</label>
                <div className="color-field">
                  <input
                    id="new-color"
                    name="color"
                    type="color"
                    className="color-input"
                    defaultValue="#1f6b4a"
                    required
                  />
                  <span className="field-hint">Usada no selo, nos cards e nos gráficos.</span>
                </div>
              </div>
              <div className="field">
                <label htmlFor="new-ideology">Ideologia *</label>
                <input
                  id="new-ideology"
                  name="ideology"
                  type="text"
                  className="input"
                  placeholder="Ex.: Centro-direita · Desenvolvimentista"
                  minLength={2}
                  maxLength={90}
                  required
                />
              </div>
              <div className="field span-2">
                <label htmlFor="new-leader">Líder do partido</label>
                <select id="new-leader" name="leaderId" className="select" defaultValue="">
                  <option value="">Definir depois (sem líder)</option>
                  {parliamentarians.map((person) => (
                    <option key={person.id} value={person.id}>
                      {leaderOptionLabel(person)}
                    </option>
                  ))}
                </select>
                <span className="field-hint">
                  Somente parlamentares com conta ativa. O vice-líder é escolhido na página do partido.
                </span>
              </div>
              <div className="field span-2">
                <label htmlFor="new-description">Descrição *</label>
                <textarea
                  id="new-description"
                  name="description"
                  className="textarea textarea-short"
                  rows={3}
                  minLength={10}
                  maxLength={900}
                  placeholder="Apresente as principais bandeiras e a história do partido."
                  required
                />
              </div>
            </div>

            <div className="field span-2">
              <label>Foto do partido (opcional)</label>
              <PartyPhotoForm sigla="" color="#1f6b4a" name="" photoUrl={null} />
            </div>

            <div className="form-actions">
              <button type="submit" className="btn btn-primary">
                <Icon name="plus" size={17} /> Criar partido
              </button>
            </div>
          </form>

          <section className="card card-pad-lg" aria-labelledby="admin-memberships-title">
            <div className="card-heading">
              <span className="eyebrow">Filiações</span>
              <h2 id="admin-memberships-title">
                Pedidos pendentes{" "}
                {pendingRequests.length > 0 && (
                  <span className="count-pill">{pendingRequests.length}</span>
                )}
              </h2>
            </div>
            <p className="panel-text">
              Normalmente o líder do partido decide. O administrador pode aprovar ou rejeitar qualquer
              pedido caso o líder esteja ausente ou o cargo esteja vago.
            </p>

            {pendingRequests.length === 0 ? (
              <div className="empty-inline">
                <p>Nenhuma solicitação de filiação pendente no momento.</p>
              </div>
            ) : (
              <div className="request-list">
                {pendingRequests.map((request) => (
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
                      <span className="request-date">{formatDateTime(request.created_at)}</span>
                    </div>
                    {request.message && (
                      <blockquote className="membership-message">“{request.message}”</blockquote>
                    )}
                    <div className="request-actions">
                      <form action={decideMembership}>
                        <input type="hidden" name="requestId" value={request.id} />
                        <input type="hidden" name="decision" value="APROVAR" />
                        <input type="hidden" name="redirectTo" value={redirectTo} />
                        <button type="submit" className="btn btn-success btn-sm">
                          <Icon name="check" size={15} /> Aprovar
                        </button>
                      </form>
                      <form action={decideMembership}>
                        <input type="hidden" name="requestId" value={request.id} />
                        <input type="hidden" name="decision" value="REJEITAR" />
                        <input type="hidden" name="redirectTo" value={redirectTo} />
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
        </div>

        <section className="admin-section" aria-labelledby="parties-list-title">
          <div className="section-head compact">
            <div>
              <span className="eyebrow">Agremiações</span>
              <h2 className="section-title" id="parties-list-title">
                Partidos registrados <span className="count-pill">{parties.length}</span>
              </h2>
              <p className="section-sub">
                Edite nome, sigla, número, cor, ideologia, descrição ou líder. O vice-líder é escolhido
                na própria página do partido.
              </p>
            </div>
          </div>

          {parties.length === 0 ? (
            <div className="card empty-state compact-empty">
              <h3>Nenhum partido cadastrado.</h3>
              <p>Use o formulário acima para criar a primeira agremiação do Parlamento.</p>
            </div>
          ) : (
            <div className="stack-md">
              {parties.map((party) => {
                const freshParty = party;
                return (
                  <article
                    key={party.id}
                    className="card party-admin-card"
                    style={{ borderLeftColor: party.color }}
                  >
                    <div className="party-admin-head">
                      <div className="party-admin-id">
                        <PartySeal
                          sigla={freshParty.sigla}
                          color={freshParty.color}
                          name={freshParty.name}
                          size="lg"
                          photoUrl={freshParty.photo_url}
                        />
                        <div>
                          <h3>{freshParty.name}</h3>
                          <span className="party-admin-sub">
                            {freshParty.sigla} · Número {freshParty.number} · {freshParty.ideology}
                          </span>
                          <div className="party-admin-meta">
                            <PartyTag sigla={freshParty.sigla} color={freshParty.color} />
                            <span>
                              Líder: <strong>{freshParty.leader_name ?? "não definido"}</strong>
                            </span>
                            <span>{freshParty.member_count} filiados</span>
                            <span>{freshParty.proposal_count} proposições</span>
                            {freshParty.pending_count > 0 && (
                              <span className="badge tone-warning">
                                {freshParty.pending_count} filiação(ões) pendente(s)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <Link href={`/partidos/${freshParty.slug}`} className="btn btn-outline btn-sm">
                        Ver página <Icon name="arrow-right" size={15} />
                      </Link>
                    </div>

                    <details className="party-edit">
                      <summary>
                        <span>
                          <Icon name="edit" size={16} /> Editar partido
                        </span>
                        <Icon name="chevron-down" size={16} />
                      </summary>
                      <form action={updateParty} className="party-edit-form">
                        <input type="hidden" name="partyId" value={freshParty.id} />
                        <div className="form-grid">
                          <div className="field">
                            <label htmlFor={`sigla-${freshParty.id}`}>Sigla *</label>
                            <input
                              id={`sigla-${freshParty.id}`}
                              name="sigla"
                              type="text"
                              className="input"
                              defaultValue={freshParty.sigla}
                              minLength={2}
                              maxLength={10}
                              pattern="[A-Za-z0-9]{2,10}"
                              title="Use de 2 a 10 letras ou números, sem espaços."
                              required
                            />
                          </div>
                          <div className="field">
                            <label htmlFor={`number-${freshParty.id}`}>Número *</label>
                            <input
                              id={`number-${freshParty.id}`}
                              name="number"
                              type="number"
                              className="input"
                              defaultValue={freshParty.number}
                              min={1}
                              max={99}
                              required
                            />
                          </div>
                          <div className="field span-2">
                            <label htmlFor={`name-${freshParty.id}`}>Nome do partido *</label>
                            <input
                              id={`name-${freshParty.id}`}
                              name="name"
                              type="text"
                              className="input"
                              defaultValue={freshParty.name}
                              minLength={3}
                              maxLength={80}
                              required
                            />
                          </div>
                          <div className="field">
                            <label htmlFor={`color-${freshParty.id}`}>Cor *</label>
                            <div className="color-field">
                              <input
                                id={`color-${freshParty.id}`}
                                name="color"
                                type="color"
                                className="color-input"
                                defaultValue={freshParty.color}
                                required
                              />
                              <span className="field-hint">Identidade visual do partido.</span>
                            </div>
                          </div>
                          <div className="field">
                            <label htmlFor={`ideology-${freshParty.id}`}>Ideologia *</label>
                            <input
                              id={`ideology-${freshParty.id}`}
                              name="ideology"
                              type="text"
                              className="input"
                              defaultValue={freshParty.ideology}
                              minLength={2}
                              maxLength={90}
                              required
                            />
                          </div>
                          <div className="field span-2">
                            <label htmlFor={`leader-${freshParty.id}`}>Líder do partido</label>
                            <select
                              id={`leader-${freshParty.id}`}
                              name="leaderId"
                              className="select"
                              defaultValue={freshParty.leader_id ?? ""}
                            >
                              <option value="">Sem líder definido</option>
                              {parliamentarians.map((person) => (
                                <option key={person.id} value={person.id}>
                                  {leaderOptionLabel(person)}
                                </option>
                              ))}
                            </select>
                            <span className="field-hint">
                              Trocar o líder filia automaticamente a nova pessoa ao partido e libera a
                              liderança anterior.
                            </span>
                          </div>
                          <div className="field span-2">
                            <label htmlFor={`description-${freshParty.id}`}>Descrição *</label>
                            <textarea
                              id={`description-${freshParty.id}`}
                              name="description"
                              className="textarea textarea-short"
                              rows={3}
                              minLength={10}
                              maxLength={900}
                              defaultValue={freshParty.description}
                              required
                            />
                          </div>
                          <div className="field span-2">
                            <label>Foto do partido</label>
                            <PartyPhotoForm
                              sigla={freshParty.sigla}
                              color={freshParty.color}
                              name={freshParty.name}
                              photoUrl={freshParty.photo_url}
                              hasExisting={Boolean(freshParty.photo_url)}
                            />
                          </div>
                        </div>
                        <div className="form-actions">
                          <button type="submit" className="btn btn-primary btn-sm">
                            Salvar partido
                          </button>
                          <span className="field-hint">
                            Alterações de perfil também podem ser feitas pelo líder na página do
                            partido.
                          </span>
                        </div>
                      </form>
                    </details>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { approveUser, rejectUser } from "@/app/actions/admin";
import { AdminNav } from "@/components/AdminNav";
import { Avatar, PartyTag, RoleTag } from "@/components/Badges";
import { Icon } from "@/components/Icon";
import { Flash } from "@/components/Notice";
import { requireAdmin } from "@/lib/auth";
import { ROLE_INFO } from "@/lib/constants";
import {
  listActiveParliamentarianUsers,
  listParties,
  listPendingMembershipRequests,
  listPendingUsers,
} from "@/lib/data";
import { formatDate, formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Administração" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;

  const pendingUsers = await listPendingUsers();
  const activeUsers = await listActiveParliamentarianUsers();
  const parties = await listParties();
  const pendingMemberships = await listPendingMembershipRequests();

  const deputies = activeUsers.filter((user) => user.role === "DEPUTADO_FEDERAL").length;
  const senators = activeUsers.filter((user) => user.role === "SENADOR").length;
  const stateDeputies = activeUsers.filter((user) => user.role === "DEPUTADO_ESTADUAL").length;

  return (
    <>
      <section className="page-banner compact-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <span>Admin</span>
          </div>
          <div className="banner-row">
            <div>
              <h1>Administração do Parlamento</h1>
              <p>
                Aprove ou rejeite contas de Deputados Federais, Senadores e Deputados Estaduais.
                Organize partidos, lideranças e filiações, e acompanhe o processo eleitoral.
              </p>
            </div>
            <Link href="/admin/partidos" className="btn btn-gold">
              <Icon name="users" size={17} /> Partidos e filiações
            </Link>
          </div>
        </div>
      </section>

      <div className="container page-body">
        <Flash sucesso={first(sp.sucesso)} erro={first(sp.erro)} />
        <AdminNav active="contas" />

        <div className="admin-stat-grid">
          <div className={`card admin-stat${pendingUsers.length > 0 ? " admin-stat-alert" : ""}`}>
            <strong>{pendingUsers.length}</strong>
            <span>Contas pendentes</span>
            <small>Aguardando sua análise</small>
          </div>
          <div className="card admin-stat">
            <strong>{deputies}</strong>
            <span>Deputados Federais</span>
            <small>Câmara dos Deputados</small>
          </div>
          <div className="card admin-stat">
            <strong>{senators}</strong>
            <span>Senadores</span>
            <small>Senado Federal</small>
          </div>
          <div className="card admin-stat">
            <strong>{stateDeputies}</strong>
            <span>Deputados Estaduais</span>
            <small>Assembleia Legislativa</small>
          </div>
          <div className="card admin-stat">
            <strong>{parties.length}</strong>
            <span>Partidos</span>
            <small>Agremiações registradas</small>
          </div>
          <div className={`card admin-stat${pendingMemberships.length > 0 ? " admin-stat-alert" : ""}`}>
            <strong>{pendingMemberships.length}</strong>
            <span>Filiações pendentes</span>
            <small>Pedidos aguardando líderes</small>
          </div>
        </div>

        <section className="admin-section" aria-labelledby="pending-title">
          <div className="section-head compact">
            <div>
              <span className="eyebrow">Aprovações</span>
              <h2 className="section-title" id="pending-title">
                Contas aguardando aprovação{" "}
                {pendingUsers.length > 0 && <span className="count-pill">{pendingUsers.length}</span>}
              </h2>
              <p className="section-sub">
                Ao aprovar, a conta é ativada e a filiação ao partido solicitado é confirmada. Ao
                rejeitar, a pessoa não poderá entrar com esse e-mail.
              </p>
            </div>
          </div>

          {pendingUsers.length === 0 ? (
            <div className="card empty-state compact-empty">
              <span className="empty-icon">
                <Icon name="check" size={26} />
              </span>
              <h3>Tudo em dia por aqui.</h3>
              <p>Nenhuma conta está aguardando aprovação neste momento.</p>
            </div>
          ) : (
            <div className="stack-md">
              {pendingUsers.map((pending) => (
                <article key={pending.id} className="card pending-card">
                  <div className="pending-main">
                    <div className="pending-head">
                      <Avatar
                        name={pending.name}
                        color={pending.requested_party_color ?? "#1f6b4a"}
                        size="lg"
                        photoUrl={pending.photo_url}
                      />
                      <div>
                        <h3>{pending.name}</h3>
                        <span className="pending-email">{pending.email}</span>
                      </div>
                    </div>
                    <div className="pending-tags">
                      <span className="badge tone-gold">{ROLE_INFO[pending.role].label}</span>
                      <span className="badge tone-neutral">UF {pending.state ?? "—"}</span>
                      {pending.requested_party_sigla ? (
                        <span className="inline-party">
                          <PartyTag
                            sigla={pending.requested_party_sigla}
                            color={pending.requested_party_color}
                          />
                          Partido solicitado: {pending.requested_party_name}
                        </span>
                      ) : (
                        <span className="party-tag muted">Sem partido solicitado</span>
                      )}
                    </div>
                    {pending.bio && <p className="pending-bio">{pending.bio}</p>}
                    <span className="pending-date">
                      <Icon name="clock" size={14} /> Cadastro enviado em{" "}
                      {formatDateTime(pending.created_at)}
                    </span>
                  </div>

                  <div className="pending-actions">
                    <form action={approveUser}>
                      <input type="hidden" name="userId" value={pending.id} />
                      <button type="submit" className="btn btn-success btn-block">
                        <Icon name="check" size={17} /> Aprovar conta
                      </button>
                    </form>
                    <form action={rejectUser}>
                      <input type="hidden" name="userId" value={pending.id} />
                      <button type="submit" className="btn btn-danger-outline btn-block">
                        <Icon name="x" size={17} /> Rejeitar
                      </button>
                    </form>
                    <span className="field-hint">
                      A pessoa será avisada na próxima tentativa de login.
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="admin-section" aria-labelledby="active-title">
          <div className="section-head compact">
            <div>
              <span className="eyebrow">Bancadas</span>
              <h2 className="section-title" id="active-title">
                Parlamentares em exercício{" "}
                <span className="count-pill">{activeUsers.length}</span>
              </h2>
              <p className="section-sub">
                Contas ativas com direito a propor, votar, se candidatar à Mesa e participar de
                partidos.
              </p>
            </div>
            <Link href="/admin/partidos" className="btn btn-outline btn-sm">
              Editar líderes e partidos <Icon name="arrow-right" size={15} />
            </Link>
          </div>

          {activeUsers.length === 0 ? (
            <div className="card empty-state compact-empty">
              <h3>Nenhum parlamentar ativo ainda.</h3>
              <p>Aprove uma conta pendente ou peça que novos participantes se cadastrem.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Parlamentar</th>
                    <th>Cargo</th>
                    <th>UF</th>
                    <th>Partido</th>
                    <th>Aprovada em</th>
                  </tr>
                </thead>
                <tbody>
                  {activeUsers.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <div className="table-person">
                          <Avatar name={member.name} color={member.party_color} size="sm" photoUrl={member.photo_url} />
                          <div>
                            <strong>{member.name}</strong>
                            <span>{member.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <RoleTag role={member.role} />
                      </td>
                      <td>{member.state ?? "—"}</td>
                      <td>
                        <PartyTag sigla={member.party_sigla} color={member.party_color} />
                      </td>
                      <td>{member.approved_at ? formatDate(member.approved_at) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

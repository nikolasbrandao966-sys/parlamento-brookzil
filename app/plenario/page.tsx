import type { Metadata } from "next";
import Link from "next/link";
import {
  closeVoting,
  openVoting,
  scheduleProposal,
  unscheduleProposal,
} from "@/app/actions/agenda";
import {
  Avatar,
  CodeBadge,
  HouseBadge,
  PartyTag,
  StatusBadge,
} from "@/components/Badges";
import { Icon } from "@/components/Icon";
import { Flash, Notice } from "@/components/Notice";
import { getCurrentUser } from "@/lib/auth";
import {
  HOUSES,
  HOUSE_INFO,
  POSITIONS,
  POSITION_INFO,
  ROLE_INFO,
  type House,
  type Position,
} from "@/lib/constants";
import {
  listAgenda,
  listAwaitingAgenda,
  type ProposalRow,
} from "@/lib/data";
import {
  formatDate,
  formatDateTime,
  parsePositiveInt,
  pluralize,
  toDateTimeLocal,
  truncate,
} from "@/lib/format";
import { getCurrentMesa, getTally, isHouseChair, type MesaMemberRow, type Tally } from "@/lib/legislative";

export const metadata: Metadata = { title: "Plenário e pauta" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isHouse(value: string | undefined): value is House {
  return Boolean(value && (HOUSES as readonly string[]).includes(value));
}

function defaultSessionValue(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const day = toDateTimeLocal(tomorrow.toISOString()).slice(0, 10);
  return `${day}T14:00`;
}

function segWidth(count: number, total: number): string {
  return `${total > 0 ? (count / total) * 100 : 0}%`;
}

export default async function PlenarioPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const casaRaw = first(sp.casa);
  const house: House = isHouse(casaRaw) ? casaRaw : "CAMARA";
  const houseInfo = HOUSE_INFO[house];

  const user = await getCurrentUser();
  const mesa = await getCurrentMesa(house);
  const mesaByPosition = new Map<Position, MesaMemberRow>(mesa.map((member) => [member.position, member]));
  const officers = POSITIONS.map((position) => ({
    position,
    member: mesaByPosition.get(position) ?? null,
  }));

  const agenda = await listAgenda(house);
  const agendaTallies = new Map<number, Tally>();
  for (const proposal of agenda) {
    if (proposal.status === "EM_VOTACAO") {
      agendaTallies.set(proposal.id, await getTally(proposal.id, proposal.current_house, proposal.type));
    }
  }

  const awaiting = await listAwaitingAgenda(house);
  const userIsChair = user ? await isHouseChair(user.id, house) : false;
  const redirectTo = `/plenario?casa=${house}`;
  const pendingPautaCount = awaiting.length;

  return (
    <>
      <section className="page-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <span>Plenário</span>
          </div>
          <div className="banner-row">
            <div>
              <h1>{houseInfo.name}</h1>
              <p>{houseInfo.description}</p>
            </div>
            <Link href="/eleicoes" className="btn btn-gold">
              <Icon name="ballot" /> Eleições da Mesa
            </Link>
          </div>
        </div>
      </section>

      <div className="container page-body">
        <Flash sucesso={first(sp.sucesso)} erro={first(sp.erro)} />

        <div className="house-tabs" role="tablist" aria-label="Casas legislativas">
          {HOUSES.map((item) => {
            const info = HOUSE_INFO[item];
            return (
              <Link
                key={item}
                href={`/plenario?casa=${item}`}
                className={`house-tab${item === house ? " active" : ""}`}
                style={item === house ? { borderColor: info.color } : undefined}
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

        {userIsChair && (
          <div className="chair-strip">
            <span className="chair-strip-icon">
              <Icon name="gavel" size={20} />
            </span>
            <div>
              <strong>Você está na Presidência desta casa.</strong>
              <span>
                Como Presidente ou Vice-Presidente, você inclui proposições na pauta, abre votações e
                encerra a votação para apurar o resultado.
              </span>
            </div>
          </div>
        )}

        <section className="floor-section" aria-labelledby="mesa-title">
          <div className="section-head compact">
            <div>
              <span className="eyebrow">Mesa Diretora</span>
              <h2 className="section-title" id="mesa-title">
                Quem dirige a {houseInfo.shortName}
              </h2>
            </div>
            <Link href={`/eleicoes?casa=${house}`} className="text-link">
              Ver eleições da casa
            </Link>
          </div>
          <div className="mesa-grid">
            {officers.map(({ position, member }) => (
              <article
                key={position}
                className={`card mesa-card${member ? "" : " vacant"}${position === "PRESIDENTE" ? " mesa-president" : ""}`}
              >
                <span className="mesa-role">{POSITION_INFO[position].label}</span>
                {member ? (
                  <>
                    <div className="mesa-person">
                      <Avatar
                        name={member.name}
                        color={member.party_color}
                        size="md"
                        photoUrl={member.photo_url}
                      />
                      <div>
                        <strong>{member.name}</strong>
                        <span>
                          {ROLE_INFO[member.role].shortLabel}
                          {member.state ? ` · ${member.state}` : ""}
                        </span>
                      </div>
                    </div>
                    <div className="mesa-foot">
                      <PartyTag sigla={member.party_sigla} color={member.party_color} />
                      <span>Desde {formatDate(member.started_at)}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="mesa-person mesa-vacant">
                      <span className="avatar avatar-md mesa-vacant-avatar" aria-hidden="true">
                        ?
                      </span>
                      <div>
                        <strong>Cargo vago</strong>
                        <span>Será preenchido na próxima eleição da casa.</span>
                      </div>
                    </div>
                    <div className="mesa-foot">
                      <span>{POSITION_INFO[position].description}</span>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="floor-section" aria-labelledby="pauta-title">
          <div className="section-head compact">
            <div>
              <span className="eyebrow">Ordem do dia</span>
              <h2 className="section-title" id="pauta-title">
                Pauta da sessão
              </h2>
              <p className="section-sub">
                Itens em votação aparecem primeiro. A ordem e a data são definidas pela Presidência da
                casa.
              </p>
            </div>
            <span className="badge tone-neutral">{pluralize(agenda.length, "item em pauta", "itens em pauta")}</span>
          </div>

          {agenda.length === 0 ? (
            <div className="card empty-state">
              <span className="empty-icon">
                <Icon name="calendar" size={26} />
              </span>
              <h3>Nenhum item na pauta desta casa.</h3>
              <p>
                {userIsChair
                  ? "Escolha uma proposição protocolada na lista abaixo e inclua-a na pauta com data e hora."
                  : "Quando o Presidente ou Vice-Presidente incluir uma proposição, ela aparecerá aqui."}
              </p>
            </div>
          ) : (
            <div className="stack-md">
              {agenda.map((proposal, index) => {
                const tally = agendaTallies.get(proposal.id) ?? null;
                const inRevision = proposal.origin_house !== proposal.current_house;
                return (
                  <article key={proposal.id} className="card agenda-card">
                    <div className="agenda-order">
                      <small>Ordem</small>
                      <strong>{proposal.pauta_order ?? index + 1}</strong>
                    </div>
                    <div className="agenda-card-body">
                      <div className="agenda-row-top">
                        <CodeBadge type={proposal.type} number={proposal.number} year={proposal.year} />
                        <StatusBadge status={proposal.status} />
                        {inRevision && <span className="badge tone-gold">Em revisão</span>}
                        {proposal.status === "EM_VOTACAO" && (
                          <span className="live-pill live-pill-dark">
                            <span className="pulse-dot" aria-hidden="true" /> Votação aberta
                          </span>
                        )}
                      </div>
                      <h3 className="agenda-card-title">
                        <Link href={`/proposicoes/${proposal.id}`}>{proposal.title}</Link>
                      </h3>
                      <p className="agenda-card-summary">{truncate(proposal.summary, 190)}</p>
                      <div className="agenda-card-meta">
                        <Avatar
                          name={proposal.author_name}
                          color={proposal.party_color}
                          size="sm"
                          photoUrl={proposal.author_photo_url}
                        />
                        <span>
                          <strong>{proposal.author_name}</strong>
                          {proposal.party_sigla ? ` · ${proposal.party_sigla}` : " · Sem partido"}
                          {proposal.author_state ? `-${proposal.author_state}` : ""}
                        </span>
                        <span className="meta-sep" aria-hidden="true">
                          •
                        </span>
                        <span>
                          <Icon name="calendar" size={14} />{" "}
                          {proposal.pauta_at ? formatDateTime(proposal.pauta_at) : "Data a definir"}
                        </span>
                        {proposal.status === "EM_VOTACAO" && proposal.voting_opened_at && (
                          <>
                            <span className="meta-sep" aria-hidden="true">
                              •
                            </span>
                            <span>Aberta desde {formatDateTime(proposal.voting_opened_at)}</span>
                          </>
                        )}
                      </div>

                      {tally && (
                        <div className="agenda-tally">
                          <div className="agenda-tally-head">
                            <span>
                              <strong>{tally.voted}</strong> de {tally.totalMembers} votaram ·{" "}
                              <strong>{tally.yes}</strong> Sim · <strong>{tally.no}</strong> Não ·{" "}
                              <strong>{tally.abstencao}</strong> Abstenções
                            </span>
                            <span className={`badge tone-${tally.quorumMet ? "success" : "warning"}`}>
                              {tally.quorumMet
                                ? "Quórum atingido"
                                : `Faltam ${Math.max(tally.quorum - tally.voted, 0)} voto(s)`}
                            </span>
                          </div>
                          <div className="bar" aria-hidden="true">
                            <span className="bar-seg sim" style={{ width: segWidth(tally.yes, tally.voted) }} />
                            <span className="bar-seg nao" style={{ width: segWidth(tally.no, tally.voted) }} />
                            <span
                              className="bar-seg abstencao"
                              style={{ width: segWidth(tally.abstencao, tally.voted) }}
                            />
                          </div>
                          <span className="agenda-tally-rule">{tally.ruleText}</span>
                        </div>
                      )}

                      <div className="agenda-card-actions">
                        <Link href={`/proposicoes/${proposal.id}`} className="btn btn-outline btn-sm">
                          Abrir proposição <Icon name="arrow-right" size={15} />
                        </Link>
                        {userIsChair && proposal.status === "EM_PAUTA" && (
                          <>
                            <form action={openVoting}>
                              <input type="hidden" name="proposalId" value={proposal.id} />
                              <input type="hidden" name="redirectTo" value={redirectTo} />
                              <button type="submit" className="btn btn-primary btn-sm">
                                <Icon name="gavel" size={16} /> Abrir votação
                              </button>
                            </form>
                            <form action={unscheduleProposal}>
                              <input type="hidden" name="proposalId" value={proposal.id} />
                              <input type="hidden" name="redirectTo" value={redirectTo} />
                              <button type="submit" className="btn btn-ghost btn-sm">
                                Retirar da pauta
                              </button>
                            </form>
                          </>
                        )}
                        {userIsChair && proposal.status === "EM_VOTACAO" && (
                          <form action={closeVoting}>
                            <input type="hidden" name="proposalId" value={proposal.id} />
                            <input type="hidden" name="redirectTo" value={redirectTo} />
                            <button type="submit" className="btn btn-danger btn-sm">
                              <Icon name="gavel" size={16} /> Encerrar e apurar
                            </button>
                          </form>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="floor-section" aria-labelledby="aguardando-title">
          <div className="section-head compact">
            <div>
              <span className="eyebrow">Fila da Presidência</span>
              <h2 className="section-title" id="aguardando-title">
                Aguardando pauta
              </h2>
              <p className="section-sub">
                Proposições protocoladas nesta casa que ainda não receberam data de sessão. Incluir na
                pauta é competência exclusiva do Presidente ou Vice-Presidente eleito.
              </p>
            </div>
            <span className="badge tone-neutral">
              {pluralize(pendingPautaCount, "aguardando", "aguardando")}
            </span>
          </div>

          {!userIsChair && pendingPautaCount > 0 && (
            <Notice kind="info">
              {user?.role === "ADMIN"
                ? "O administrador organiza contas, partidos e eleições, mas não interfere na pauta. Ela é definida pelo Presidente ou Vice-Presidente eleito pela casa."
                : user
                  ? "Somente o Presidente ou o Vice-Presidente desta casa podem incluir itens na pauta e abrir votações."
                  : "Entre com uma conta parlamentar para acompanhar. A pauta é definida pelo Presidente eleito da casa."}
            </Notice>
          )}

          {awaiting.length === 0 ? (
            <div className="card empty-state compact-empty">
              <span className="empty-icon">
                <Icon name="check" size={26} />
              </span>
              <h3>Nada aguardando pauta nesta casa.</h3>
              <p>Todas as proposições protocoladas já foram pautadas ou estão em outro estágio.</p>
            </div>
          ) : (
            <div className="stack-md">
              {awaiting.map((proposal) => (
                <AwaitingCard
                  key={proposal.id}
                  proposal={proposal}
                  canSchedule={userIsChair}
                  redirectTo={redirectTo}
                  defaultDateTime={defaultSessionValue()}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function AwaitingCard({
  proposal,
  canSchedule,
  redirectTo,
  defaultDateTime,
}: {
  proposal: ProposalRow;
  canSchedule: boolean;
  redirectTo: string;
  defaultDateTime: string;
}) {
  const inRevision = proposal.origin_house !== proposal.current_house;
  return (
    <article className="card await-card">
      <div className="await-main">
        <div className="agenda-row-top">
          <CodeBadge type={proposal.type} number={proposal.number} year={proposal.year} />
          <HouseBadge house={proposal.current_house} />
          <StatusBadge status={proposal.status} />
          {inRevision && <span className="badge tone-gold">Em revisão</span>}
        </div>
        <h3 className="await-title">
          <Link href={`/proposicoes/${proposal.id}`}>{proposal.title}</Link>
        </h3>
        <div className="await-meta">
          <Avatar name={proposal.author_name} color={proposal.party_color} size="sm" photoUrl={proposal.author_photo_url} />
          <span>
            <strong>{proposal.author_name}</strong>
            {proposal.party_sigla ? ` · ${proposal.party_sigla}` : " · Sem partido"}
            {proposal.author_state ? `-${proposal.author_state}` : ""}
          </span>
          <span className="meta-sep" aria-hidden="true">
            •
          </span>
          <span>Protocolada em {formatDate(proposal.created_at)}</span>
          {inRevision && (
            <>
              <span className="meta-sep" aria-hidden="true">
                •
              </span>
              <span>Aprovada na {HOUSE_INFO[proposal.origin_house].shortName}</span>
            </>
          )}
        </div>
      </div>

      {canSchedule ? (
        <form action={scheduleProposal} className="schedule-form">
          <input type="hidden" name="proposalId" value={proposal.id} />
          <input type="hidden" name="redirectTo" value={redirectTo} />
          <div className="field">
            <label htmlFor={`pauta-${proposal.id}`}>Data e hora da sessão</label>
            <input
              id={`pauta-${proposal.id}`}
              type="datetime-local"
              name="pautaAt"
              className="input"
              defaultValue={defaultDateTime}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm">
            <Icon name="calendar" size={16} /> Incluir na pauta
          </button>
        </form>
      ) : (
        <Link href={`/proposicoes/${proposal.id}`} className="btn btn-outline btn-sm">
          Ver proposição
        </Link>
      )}
    </article>
  );
}

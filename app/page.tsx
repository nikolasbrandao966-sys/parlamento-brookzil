import Link from "next/link";
import { CapitolArt } from "@/components/CapitolArt";
import { Icon } from "@/components/Icon";
import { ProposalCard } from "@/components/ProposalCard";
import { CodeBadge, HouseBadge, PartySeal, StatusBadge } from "@/components/Badges";
import { getCurrentUser } from "@/lib/auth";
import {
  getHomeStats,
  getPartyBySlug,
  listAgenda,
  listOpenVoting,
  listParties,
  listProposals,
  type ProposalRow,
} from "@/lib/data";
import { HOUSES, HOUSE_INFO, type House } from "@/lib/constants";
import {
  formatDateTime,
  formatDayNumber,
  formatMonthShort,
  truncate,
} from "@/lib/format";
import { getCurrentMesa, getTally } from "@/lib/legislative";
import type { MesaMemberRow } from "@/lib/legislative";

export default async function HomePage() {
  const user = await getCurrentUser();
  const stats = await getHomeStats();
  const featured = (await listOpenVoting(1))[0] ?? null;
  const featuredTally = featured ? await getTally(featured.id, featured.current_house, featured.type) : null;

  const upcoming: Array<{ proposal: ProposalRow; house: House }> = [];
  for (const house of HOUSES) {
    for (const proposal of await listAgenda(house)) {
      if (proposal.status === "EM_PAUTA") upcoming.push({ proposal, house });
    }
  }
  upcoming.sort((a, b) => {
    const aTime = a.proposal.pauta_at ? new Date(a.proposal.pauta_at).getTime() : Number.MAX_SAFE_INTEGER;
    const bTime = b.proposal.pauta_at ? new Date(b.proposal.pauta_at).getTime() : Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });
  const nextSessions = upcoming.slice(0, 4);

  const latest = await listProposals({ limit: 6 });
  const parties = await listParties();

  const mesas = new Map<House, MesaMemberRow[]>();
  for (const house of HOUSES) mesas.set(house, await getCurrentMesa(house));

  const memberCounts: Record<House, number> = {
    CAMARA: stats.deputies,
    SENADO: stats.senators,
    ASSEMBLEIA: stats.stateDeputies,
  };

  const featuredParty = featured?.party_slug ? await getPartyBySlug(featured.party_slug) : undefined;

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="hero-kicker">Simulação legislativa · Brookhaven</span>
            <h1 className="display">
              A política de Brookhaven acontece <em>aqui</em>.
            </h1>
            <p className="hero-lead">
              Proponha leis, emendas e mudanças na Constituição. Vote com o seu partido. Eleja a Mesa
              Diretora e dispute a Presidência da Câmara. Um Parlamento completo, com Câmara dos
              Deputados, Senado Federal e Assembleia Legislativa.
            </p>
            <div className="hero-actions">
              {user ? (
                <>
                  <Link href="/painel" className="btn btn-gold btn-lg">
                    Abrir meu painel <Icon name="arrow-right" />
                  </Link>
                  <Link href="/plenario" className="btn btn-outline-light btn-lg">
                    Ver plenário
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/registro" className="btn btn-gold btn-lg">
                    Criar conta parlamentar <Icon name="arrow-right" />
                  </Link>
                  <Link href="/login" className="btn btn-outline-light btn-lg">
                    Entrar no Parlamento
                  </Link>
                </>
              )}
            </div>
            <div className="hero-meta">
              <div>
                <strong>3 casas legislativas</strong>
                <span>Câmara, Senado e Assembleia</span>
              </div>
              <div>
                <strong>{stats.parties} partidos com líderes</strong>
                <span>Filiação, troca de legenda e vice-liderança</span>
              </div>
              <div>
                <strong>Voto nominal e público</strong>
                <span>Quórum e maioria apurados na hora</span>
              </div>
            </div>
          </div>

          <div className="hero-art">
            <CapitolArt />
            {featured && featuredTally ? (
              <div className="hero-vote-card">
                <div className="hero-vote-top">
                  <CodeBadge type={featured.type} number={featured.number} year={featured.year} />
                  <span className="live-pill">
                    <span className="pulse-dot" aria-hidden="true" /> Ao vivo
                  </span>
                </div>
                <strong>{truncate(featured.title, 74)}</strong>
                <span className="hero-vote-house">{HOUSE_INFO[featured.current_house].name}</span>
                <div className="hero-vote-nums">
                  <span>
                    <b>{featuredTally.yes}</b> Sim
                  </span>
                  <span>
                    <b>{featuredTally.no}</b> Não
                  </span>
                  <span>
                    <b>{featuredTally.voted}</b> de {featuredTally.totalMembers} votaram
                  </span>
                </div>
                <Link href={`/proposicoes/${featured.id}`} className="hero-vote-link">
                  Acompanhar e votar <Icon name="arrow-right" size={16} />
                </Link>
              </div>
            ) : (
              <div className="hero-vote-card">
                <div className="hero-vote-top">
                  <span className="badge code-badge">Plenário</span>
                </div>
                <strong>Nenhuma votação aberta neste momento.</strong>
                <span className="hero-vote-house">A pauta é definida pelos Presidentes das casas.</span>
                <Link href="/plenario" className="hero-vote-link">
                  Abrir o plenário <Icon name="arrow-right" size={16} />
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="container">
        <div className="stats-strip" aria-label="Números do Parlamento">
          <div className="stat-cell">
            <div className="stat-value">{stats.activeParliamentarians}</div>
            <div className="stat-label">Parlamentares em exercício</div>
            <div className="stat-hint">
              {stats.deputies} federais · {stats.senators} senadores · {stats.stateDeputies} estaduais
            </div>
          </div>
          <div className="stat-cell">
            <div className="stat-value">{stats.parties}</div>
            <div className="stat-label">Partidos políticos</div>
            <div className="stat-hint">Com líder, vice-líder e filiados</div>
          </div>
          <div className="stat-cell">
            <div className="stat-value">{stats.proposals}</div>
            <div className="stat-label">Proposições protocoladas</div>
            <div className="stat-hint">Leis, PECs, emendas e requerimentos</div>
          </div>
          <div className="stat-cell stat-cell-live">
            <div className="stat-value">{stats.openVotes}</div>
            <div className="stat-label">Votações abertas agora</div>
            <div className="stat-hint">
              {stats.openElections > 0
                ? `${stats.openElections} eleição(ões) da Mesa em andamento`
                : "Nenhuma eleição aberta no momento"}
            </div>
          </div>
        </div>
      </div>

      <section className="container section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Plenário em atividade</span>
            <h2 className="section-title">Em votação agora</h2>
          </div>
          <Link href="/plenario" className="btn btn-outline btn-sm">
            Abrir plenário <Icon name="arrow-right" size={16} />
          </Link>
        </div>

        {featured && featuredTally ? (
          <div className="card feature-vote">
            <div className="feature-vote-main">
              <div className="feature-tags">
                <CodeBadge type={featured.type} number={featured.number} year={featured.year} />
                <StatusBadge status={featured.status} />
                <HouseBadge house={featured.current_house} />
              </div>
              <h3 className="feature-title">
                <Link href={`/proposicoes/${featured.id}`}>{featured.title}</Link>
              </h3>
              <p className="feature-summary">{featured.summary}</p>
              <div className="feature-author">
                <PartySeal
                  sigla={featured.party_sigla}
                  color={featured.party_color}
                  name={featured.party_name}
                  size="md"
                  photoUrl={featuredParty?.photo_url ?? null}
                />
                <div>
                  <strong>{featured.author_name}</strong>
                  <span>
                    {featured.party_sigla ?? "Sem partido"}
                    {featured.party_name ? ` · ${featured.party_name}` : ""}
                    {featured.author_state ? ` · ${featured.author_state}` : ""}
                  </span>
                </div>
                {featuredParty && (
                  <Link href={`/partidos/${featuredParty.slug}`} className="text-link feature-party-link">
                    Conhecer partido
                  </Link>
                )}
              </div>
            </div>
            <div className="feature-vote-side">
              <span className="eyebrow">Apuração parcial</span>
              <div className="tally-numbers">
                <div className="tally-box sim">
                  <strong>{featuredTally.yes}</strong>
                  <span>Sim</span>
                </div>
                <div className="tally-box nao">
                  <strong>{featuredTally.no}</strong>
                  <span>Não</span>
                </div>
                <div className="tally-box abstencao">
                  <strong>{featuredTally.abstencao}</strong>
                  <span>Abstenção</span>
                </div>
              </div>
              <div className="bar" aria-hidden="true">
                <span
                  className="bar-seg sim"
                  style={{ width: `${(featuredTally.yes / Math.max(featuredTally.voted, 1)) * 100}%` }}
                />
                <span
                  className="bar-seg nao"
                  style={{ width: `${(featuredTally.no / Math.max(featuredTally.voted, 1)) * 100}%` }}
                />
                <span
                  className="bar-seg abstencao"
                  style={{ width: `${(featuredTally.abstencao / Math.max(featuredTally.voted, 1)) * 100}%` }}
                />
              </div>
              <div className="feature-quorum">
                <span>
                  Quórum: <strong>{featuredTally.voted}</strong> de {featuredTally.totalMembers} votos
                  registrados
                </span>
                <span className={`badge tone-${featuredTally.approvedIfClosedNow ? "success" : "warning"}`}>
                  {featuredTally.approvedIfClosedNow ? "Aprovaria se encerrasse agora" : "Ainda sem votos suficientes"}
                </span>
              </div>
              <p className="feature-rule">{featuredTally.ruleText}</p>
              <Link href={`/proposicoes/${featured.id}`} className="btn btn-primary btn-block">
                Ler e votar <Icon name="gavel" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="card empty-state">
            <span className="empty-icon">
              <Icon name="gavel" size={26} />
            </span>
            <h3>O plenário está sem votações abertas.</h3>
            <p>
              Quando o Presidente de uma casa abrir a votação de um item da pauta, ele aparece aqui e
              no painel do plenário.
            </p>
            <Link href="/proposicoes" className="btn btn-outline">
              Ver proposições em tramitação
            </Link>
          </div>
        )}
      </section>

      <section className="container section">
        <div className="home-split">
          <div>
            <div className="section-head compact">
              <div>
                <span className="eyebrow">Agenda das casas</span>
                <h2 className="section-title">Próximas sessões</h2>
              </div>
              <Link href="/plenario" className="text-link">
                Pauta completa
              </Link>
            </div>
            <div className="card card-pad agenda-list">
              {nextSessions.length > 0 ? (
                nextSessions.map(({ proposal, house }) => (
                  <Link
                    key={proposal.id}
                    href={`/proposicoes/${proposal.id}`}
                    className="agenda-row"
                  >
                    <div className="date-tile" style={{ borderColor: `${HOUSE_INFO[house].color}44` }}>
                      <strong>{formatDayNumber(proposal.pauta_at)}</strong>
                      <span>{formatMonthShort(proposal.pauta_at)}</span>
                    </div>
                    <div className="agenda-row-body">
                      <div className="agenda-row-top">
                        <HouseBadge house={house} />
                        <span className="proposal-code">
                          {proposal.type} {proposal.number}/{proposal.year}
                        </span>
                      </div>
                      <strong className="agenda-row-title">{truncate(proposal.title, 78)}</strong>
                      <span className="agenda-row-time">
                        <Icon name="clock" size={14} /> {formatDateTime(proposal.pauta_at)} · Sessão
                        ordinária
                      </span>
                    </div>
                  </Link>
                ))
              ) : (
                <div className="empty-inline">
                  <p>Nenhum item em pauta neste momento.</p>
                  <Link href="/plenario" className="text-link">
                    Ver o plenário
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="section-head compact">
              <div>
                <span className="eyebrow">Tramitação</span>
                <h2 className="section-title">Últimas proposições</h2>
              </div>
              <Link href="/proposicoes" className="text-link">
                Ver todas
              </Link>
            </div>
            <div className="proposals-grid home-proposals">
              {latest.map((proposal) => (
                <ProposalCard key={proposal.id} proposal={proposal} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="section-tint">
        <div className="container section">
          <div className="section-head center">
            <div>
              <span className="eyebrow">Como funciona</span>
              <h2 className="section-title">Do cadastro à promulgação</h2>
              <p className="section-sub">
                O Parlamento Brookzil reproduz o caminho real de uma proposição, adaptado para o
                roleplay político de Brookhaven.
              </p>
            </div>
          </div>
          <div className="steps-grid">
            <article className="step-card">
              <span className="step-num">01</span>
              <span className="step-icon">
                <Icon name="shield" size={22} />
              </span>
              <h3>Cadastro e aprovação</h3>
              <p>
                Crie sua conta como Deputado Federal, Senador ou Deputado Estadual, escolha um partido
                e aguarde a aprovação do administrador.
              </p>
            </article>
            <article className="step-card">
              <span className="step-num">02</span>
              <span className="step-icon">
                <Icon name="file" size={22} />
              </span>
              <h3>Proposições</h3>
              <p>
                Apresente projetos de lei, leis complementares, PECs, emendas orçamentárias e
                requerimentos. Salve rascunhos e protocole quando estiver pronto.
              </p>
            </article>
            <article className="step-card">
              <span className="step-num">03</span>
              <span className="step-icon">
                <Icon name="gavel" size={22} />
              </span>
              <h3>Pauta e votação</h3>
              <p>
                O Presidente da casa inclui a matéria na pauta, abre a votação e cada parlamentar
                registra seu voto nominal. O sistema apura quórum e maioria.
              </p>
            </article>
            <article className="step-card">
              <span className="step-num">04</span>
              <span className="step-icon">
                <Icon name="ballot" size={22} />
              </span>
              <h3>Eleição da Mesa</h3>
              <p>
                A casa elege Presidente, Vice-Presidente e Secretários. O Presidente eleito dirige as
                sessões, pauta os projetos e abre e encerra votações.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Estrutura</span>
            <h2 className="section-title">Três casas, uma nação</h2>
            <p className="section-sub">
              Cada casa tem parlamentares próprios, Mesa Diretora eleita e regras de votação. Matérias
              federais aprovadas na casa de origem seguem para revisão da outra casa.
            </p>
          </div>
        </div>
        <div className="houses-grid">
          {HOUSES.map((house) => {
            const info = HOUSE_INFO[house];
            const president = mesas.get(house)?.find((member) => member.position === "PRESIDENTE");
            return (
              <article
                key={house}
                className="card house-card"
                style={{ borderTopColor: info.color }}
              >
                <div className="house-card-head">
                  <HouseBadge house={house} />
                  <span className="house-members">
                    <Icon name="users" size={15} /> {memberCounts[house]} parlamentares
                  </span>
                </div>
                <h3>{info.name}</h3>
                <p>{info.description}</p>
                <div className="house-president">
                  <span className="mini-label">Presidência</span>
                  {president ? (
                    <strong>
                      {president.name}
                      {president.party_sigla ? ` · ${president.party_sigla}` : ""}
                    </strong>
                  ) : (
                    <strong className="muted">Mesa em formação</strong>
                  )}
                </div>
                <Link href={`/plenario?casa=${house}`} className="text-link">
                  Abrir plenário da {info.shortName} <Icon name="arrow-right" size={15} />
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Representação</span>
            <h2 className="section-title">Partidos e lideranças</h2>
          </div>
          <Link href="/partidos" className="btn btn-outline btn-sm">
            Todos os partidos <Icon name="arrow-right" size={16} />
          </Link>
        </div>
        <div className="party-grid">
          {parties.map((party) => (
            <Link
              key={party.id}
              href={`/partidos/${party.slug}`}
              className="card card-hover party-card"
              style={{ borderTopColor: party.color }}
            >
              <div className="party-card-head">
                <PartySeal sigla={party.sigla} color={party.color} name={party.name} size="lg" photoUrl={party.photo_url} />
                <div>
                  <strong>{party.name}</strong>
                  <span>
                    {party.sigla} · {party.number}
                  </span>
                </div>
              </div>
              <p className="party-ideology">{party.ideology}</p>
              <div className="party-leader">
                <span className="mini-label">Liderança</span>
                <strong>{party.leader_name ?? "Sem líder definido"}</strong>
              </div>
              <div className="party-card-foot">
                <span>{party.member_count} filiados</span>
                <span>{party.proposal_count} proposições</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="container section">
        <div className="cta-band">
          <div>
            <span className="eyebrow eyebrow-light">Sua cadeira está esperando</span>
            <h2>Pronto para fazer política em Brookhaven?</h2>
            <p>
              O cadastro leva menos de dois minutos. Escolha seu cargo, seu partido e comece a
              construir seu mandato.
            </p>
          </div>
          <div className="cta-actions">
            {user ? (
              <>
                <Link href="/painel" className="btn btn-gold btn-lg">
                  Ir para o meu painel <Icon name="arrow-right" />
                </Link>
                <Link href="/proposicoes/nova" className="btn btn-outline-light btn-lg">
                  Nova proposição
                </Link>
              </>
            ) : (
              <>
                <Link href="/registro" className="btn btn-gold btn-lg">
                  Criar conta parlamentar <Icon name="arrow-right" />
                </Link>
                <Link href="/login" className="btn btn-outline-light btn-lg">
                  Já tenho conta
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

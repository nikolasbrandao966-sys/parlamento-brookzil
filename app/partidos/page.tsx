import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PartySeal } from "@/components/Badges";
import { Flash } from "@/components/Notice";
import { getCurrentUser } from "@/lib/auth";
import { listParties } from "@/lib/data";
import { pluralize, truncate } from "@/lib/format";

export const metadata: Metadata = { title: "Partidos políticos" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function PartiesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const parties = await listParties();
  const totalMembers = parties.reduce((sum, party) => sum + party.member_count, 0);
  const totalProposals = parties.reduce((sum, party) => sum + party.proposal_count, 0);

  return (
    <>
      <section className="page-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <span>Partidos</span>
          </div>
          <div className="banner-row">
            <div>
              <h1>Partidos políticos</h1>
              <p>
                Cada partido tem um líder, um vice-líder e uma bancada. Filiados podem pedir troca de
                legenda; líderes aprovam filiações e representam a agremiação no Parlamento.
              </p>
            </div>
            {user?.role === "ADMIN" ? (
              <Link href="/admin/partidos" className="btn btn-gold">
                <Icon name="edit" size={17} /> Gerenciar partidos
              </Link>
            ) : user ? (
              <Link href="/painel" className="btn btn-gold">
                <Icon name="arrow-right" /> Abrir meu painel
              </Link>
            ) : (
              <Link href="/registro" className="btn btn-gold">
                Criar conta parlamentar <Icon name="arrow-right" />
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="container page-body">
        <Flash sucesso={first(sp.sucesso)} erro={first(sp.erro)} />

        <div className="party-stats">
          <div className="party-stat">
            <strong>{parties.length}</strong>
            <span>Partidos registrados</span>
          </div>
          <div className="party-stat">
            <strong>{totalMembers}</strong>
            <span>Parlamentares filiados</span>
          </div>
          <div className="party-stat">
            <strong>{totalProposals}</strong>
            <span>Proposições apresentadas</span>
          </div>
          <div className="party-stat party-stat-note">
            <Icon name="shield" size={18} />
            <span>
              Líderes são definidos pelo administrador ou eleitos internamente pela dinâmica do
              partido.
            </span>
          </div>
        </div>

        {parties.length === 0 ? (
          <div className="card empty-state">
            <span className="empty-icon">
              <Icon name="users" size={26} />
            </span>
            <h3>Ainda não há partidos registrados.</h3>
            <p>O administrador do Parlamento pode criar as primeiras agremiações na área Admin.</p>
          </div>
        ) : (
          <div className="party-grid party-grid-page">
            {parties.map((party) => (
              <Link
                key={party.id}
                href={`/partidos/${party.slug}`}
                className="card card-hover party-card party-card-page"
                style={{ borderTopColor: party.color }}
              >
                <div className="party-card-head">
                  <PartySeal sigla={party.sigla} color={party.color} name={party.name} size="lg" photoUrl={party.photo_url} />
                  <div>
                    <strong>{party.name}</strong>
                    <span>
                      {party.sigla} · Número {party.number}
                    </span>
                  </div>
                </div>
                <span className="party-ideology">{party.ideology}</span>
                <p className="party-description">{truncate(party.description, 165)}</p>
                <div className="party-leader">
                  <span className="mini-label">Liderança</span>
                  <strong>{party.leader_name ?? "Sem líder definido"}</strong>
                </div>
                <div className="party-card-foot">
                  <span>
                    <Icon name="users" size={14} /> {pluralize(party.member_count, "filiado", "filiados")}
                  </span>
                  <span>
                    <Icon name="file" size={14} /> {pluralize(party.proposal_count, "proposição", "proposições")}
                  </span>
                </div>
                <span className="text-link party-card-link">
                  Conhecer o partido <Icon name="arrow-right" size={15} />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

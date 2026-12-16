import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Flash } from "@/components/Notice";
import { ProposalCard } from "@/components/ProposalCard";
import { getCurrentUser } from "@/lib/auth";
import {
  HOUSES,
  HOUSE_INFO,
  PROPOSAL_STATUSES,
  PROPOSAL_TYPES,
  STATUS_INFO,
  TYPE_INFO,
  type House,
  type ProposalStatus,
  type ProposalType,
} from "@/lib/constants";
import { listProposals } from "@/lib/data";
import { pluralize } from "@/lib/format";

export const metadata: Metadata = { title: "Proposições" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ProposalsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const user = await getCurrentUser();

  const houseRaw = first(sp.casa) ?? "";
  const typeRaw = first(sp.tipo) ?? "";
  const statusRaw = first(sp.status) ?? "";
  const q = (first(sp.q) ?? "").trim().slice(0, 100);

  const house = (HOUSES as readonly string[]).includes(houseRaw) ? (houseRaw as House) : null;
  const type = (PROPOSAL_TYPES as readonly string[]).includes(typeRaw) ? (typeRaw as ProposalType) : null;
  const status =
    (PROPOSAL_STATUSES as readonly string[]).includes(statusRaw) && statusRaw !== "RASCUNHO"
      ? (statusRaw as ProposalStatus)
      : null;

  const proposals = await listProposals({ house, type, status, q, limit: 100 });
  const hasFilters = Boolean(house || type || status || q);
  const canPropose = Boolean(user && user.role !== "ADMIN");

  return (
    <>
      <section className="page-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <span>Proposições</span>
          </div>
          <div className="banner-row">
            <div>
              <h1>Proposições e matérias legislativas</h1>
              <p>
                Acompanhe projetos de lei, leis complementares, propostas de emenda à Constituição,
                emendas parlamentares e requerimentos em tramitação nas três casas.
              </p>
            </div>
            {canPropose ? (
              <Link href="/proposicoes/nova" className="btn btn-gold btn-lg">
                <Icon name="plus" /> Nova proposição
              </Link>
            ) : user?.role === "ADMIN" ? null : (
              <Link
                href={user ? "/painel" : "/login?next=%2Fproposicoes%2Fnova"}
                className="btn btn-gold btn-lg"
              >
                {user ? "Abrir meu painel" : "Entrar para propor"} <Icon name="arrow-right" />
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="container page-body">
        <Flash sucesso={first(sp.sucesso)} erro={first(sp.erro)} />

        <form method="get" action="/proposicoes" className="filters card">
          <div className="field filters-grow">
            <label htmlFor="filter-q">Buscar</label>
            <input
              id="filter-q"
              name="q"
              type="search"
              className="input"
              placeholder="Título, ementa, autor ou número..."
              defaultValue={q}
              maxLength={100}
            />
          </div>
          <div className="field">
            <label htmlFor="filter-house">Casa</label>
            <select id="filter-house" name="casa" className="select" defaultValue={house ?? ""}>
              <option value="">Todas as casas</option>
              {HOUSES.map((item) => (
                <option key={item} value={item}>
                  {HOUSE_INFO[item].shortName}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-type">Tipo</label>
            <select id="filter-type" name="tipo" className="select" defaultValue={type ?? ""}>
              <option value="">Todos os tipos</option>
              {PROPOSAL_TYPES.map((item) => (
                <option key={item} value={item}>
                  {item} · {TYPE_INFO[item].shortDescription}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-status">Situação</label>
            <select id="filter-status" name="status" className="select" defaultValue={status ?? ""}>
              <option value="">Todas as situações</option>
              {PROPOSAL_STATUSES.filter((item) => item !== "RASCUNHO").map((item) => (
                <option key={item} value={item}>
                  {STATUS_INFO[item].label}
                </option>
              ))}
            </select>
          </div>
          <div className="filters-actions">
            <button type="submit" className="btn btn-primary">
              <Icon name="search" size={17} /> Filtrar
            </button>
            {hasFilters && (
              <Link href="/proposicoes" className="btn btn-ghost">
                Limpar
              </Link>
            )}
          </div>
        </form>

        <div className="results-bar">
          <span>
            <strong>{pluralize(proposals.length, "proposição encontrada", "proposições encontradas")}</strong>
            {hasFilters ? " com os filtros atuais" : " no Parlamento"}
          </span>
          <span className="results-note">Rascunhos aparecem apenas no painel de quem escreveu.</span>
        </div>

        {proposals.length > 0 ? (
          <div className="proposals-grid">
            {proposals.map((proposal) => (
              <ProposalCard key={proposal.id} proposal={proposal} />
            ))}
          </div>
        ) : (
          <div className="card empty-state">
            <span className="empty-icon">
              <Icon name="file" size={26} />
            </span>
            <h3>Nenhuma proposição encontrada</h3>
            <p>
              Tente remover algum filtro ou buscar por outro termo. Se você é parlamentar, pode
              apresentar a primeira matéria sobre este tema.
            </p>
            <div className="empty-actions">
              {hasFilters && (
                <Link href="/proposicoes" className="btn btn-outline">
                  Limpar filtros
                </Link>
              )}
              {canPropose && (
                <Link href="/proposicoes/nova" className="btn btn-primary">
                  <Icon name="plus" /> Nova proposição
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

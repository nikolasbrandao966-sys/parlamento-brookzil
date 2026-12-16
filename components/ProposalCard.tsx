import Link from "next/link";
import type { ProposalRow } from "@/lib/data";
import { formatDate, truncate } from "@/lib/format";
import { Avatar, CodeBadge, HouseBadge, StatusBadge } from "./Badges";

const ACTIVE_STATUSES = new Set(["PROTOCOLADO", "EM_PAUTA", "EM_VOTACAO"]);

export function ProposalCard({ proposal }: { proposal: ProposalRow }) {
  const inRevision =
    ACTIVE_STATUSES.has(proposal.status) && proposal.current_house !== proposal.origin_house;

  return (
    <article className="card card-hover proposal-card">
      <div className="proposal-card-top">
        <CodeBadge type={proposal.type} number={proposal.number} year={proposal.year} />
        <StatusBadge status={proposal.status} />
        <HouseBadge house={proposal.current_house} />
        {inRevision && <span className="badge tone-gold">Em revisão</span>}
      </div>
      <h3 className="proposal-title">
        <Link href={`/proposicoes/${proposal.id}`}>{proposal.title}</Link>
      </h3>
      <p className="proposal-summary">{truncate(proposal.summary, 200)}</p>
      <div className="proposal-meta">
        <Avatar
          name={proposal.author_name}
          color={proposal.party_color}
          size="sm"
          photoUrl={proposal.author_photo_url}
        />
        <span className="proposal-author">
          <strong>{proposal.author_name}</strong>
          {proposal.party_sigla ? ` · ${proposal.party_sigla}` : " · Sem partido"}
          {proposal.author_state ? `-${proposal.author_state}` : ""}
        </span>
        <span className="proposal-date">{formatDate(proposal.created_at)}</span>
      </div>
    </article>
  );
}

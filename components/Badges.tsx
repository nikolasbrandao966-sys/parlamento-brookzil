import type { ReactNode } from "react";
import {
  HOUSE_INFO,
  ROLE_INFO,
  STATUS_INFO,
  TYPE_INFO,
  type House,
  type ProposalStatus,
  type ProposalType,
  type Role,
} from "@/lib/constants";
import { initials } from "@/lib/format";

export function StatusBadge({ status }: { status: ProposalStatus }) {
  const info = STATUS_INFO[status];
  return (
    <span className={`badge tone-${info.tone}`} title={info.description}>
      {status === "EM_VOTACAO" && <span className="pulse-dot" aria-hidden="true" />}
      {info.label}
    </span>
  );
}

export function HouseBadge({ house }: { house: House }) {
  const info = HOUSE_INFO[house];
  return (
    <span
      className="badge house-badge"
      style={{ backgroundColor: info.softColor, color: info.color, borderColor: `${info.color}33` }}
    >
      {info.shortName}
    </span>
  );
}

export function CodeBadge({
  type,
  number,
  year,
}: {
  type: ProposalType;
  number: number;
  year: number;
}) {
  return (
    <span className="badge code-badge" title={TYPE_INFO[type].label}>
      {type} {number}/{year}
    </span>
  );
}

export function Avatar({
  name,
  color,
  size = "md",
  photoUrl,
}: {
  name: string;
  color?: string | null;
  size?: "sm" | "md" | "lg";
  photoUrl?: string | null;
}) {
  const hasPhoto = Boolean(photoUrl);
  return (
    <span
      className={`avatar avatar-${size}${hasPhoto ? " avatar-has-photo" : ""}`}
      style={{ backgroundColor: hasPhoto ? "#ebe6d8" : color || "#1f6b4a" }}
      aria-hidden="true"
    >
      {hasPhoto ? <img src={photoUrl ?? undefined} alt="" draggable={false} /> : initials(name)}
    </span>
  );
}

export function PartySeal({
  sigla,
  color,
  name,
  size = "md",
  photoUrl,
}: {
  sigla: string | null;
  color?: string | null;
  name?: string | null;
  size?: "sm" | "md" | "lg";
  photoUrl?: string | null;
}) {
  const fontSize = sigla && sigla.length > 6 ? (size === "lg" ? "0.7rem" : "0.58rem") : undefined;
  if (photoUrl) {
    return (
      <span
        className={`party-seal party-seal-${size} party-seal-photo`}
        style={{ backgroundColor: color || "#1f6b4a" }}
        title={name ?? sigla ?? ""}
      >
        <img src={photoUrl} alt={name ?? sigla ?? ""} draggable={false} />
      </span>
    );
  }
  if (!sigla) {
    return (
      <span className={`party-seal party-seal-${size}`} style={{ backgroundColor: "#8a918c" }} title="Sem partido">
        SP
      </span>
    );
  }
  return (
    <span
      className={`party-seal party-seal-${size}`}
      style={{ backgroundColor: color || "#1f6b4a", fontSize }}
      title={name ?? sigla}
    >
      {sigla}
    </span>
  );
}

export function PartyTag({ sigla, color }: { sigla: string | null; color?: string | null }) {
  if (!sigla) return <span className="party-tag muted">Sem partido</span>;
  return (
    <span className="party-tag">
      <span className="party-dot" style={{ backgroundColor: color || "#1f6b4a" }} aria-hidden="true" />
      {sigla}
    </span>
  );
}

export function RoleTag({ role, state }: { role: Role; state?: string | null }) {
  return (
    <span className="role-tag">
      {ROLE_INFO[role].label}
      {state ? ` · ${state}` : ""}
    </span>
  );
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: string }) {
  return <span className={`badge tone-${tone}`}>{children}</span>;
}

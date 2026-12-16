import Link from "next/link";
import { Icon } from "./Icon";

export function AdminNav({ active }: { active: "contas" | "partidos" }) {
  return (
    <nav className="admin-nav" aria-label="Navegação do administrador">
      <Link href="/admin" className={`pill-tab${active === "contas" ? " active" : ""}`}>
        <Icon name="shield" size={16} /> Contas e aprovações
      </Link>
      <Link href="/admin/partidos" className={`pill-tab${active === "partidos" ? " active" : ""}`}>
        <Icon name="users" size={16} /> Partidos e filiações
      </Link>
      <Link href="/eleicoes" className="pill-tab">
        <Icon name="ballot" size={16} /> Eleições
      </Link>
      <Link href="/proposicoes" className="pill-tab">
        <Icon name="file" size={16} /> Proposições
      </Link>
    </nav>
  );
}

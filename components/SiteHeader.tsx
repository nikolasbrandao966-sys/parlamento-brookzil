"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SessionUser } from "@/lib/auth";
import { logout } from "@/app/actions/auth";
import { ROLE_INFO } from "@/lib/constants";
import { firstName } from "@/lib/format";
import { Logo } from "./Logo";
import { Icon } from "./Icon";
import { Avatar } from "./Badges";

const NAV_ITEMS = [
  { href: "/", label: "Início" },
  { href: "/proposicoes", label: "Proposições" },
  { href: "/plenario", label: "Plenário" },
  { href: "/eleicoes", label: "Eleições" },
  { href: "/partidos", label: "Partidos" },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader({ user }: { user: SessionUser | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = [
    ...NAV_ITEMS,
    ...(user ? [{ href: "/painel", label: "Painel" }] : []),
    ...(user?.role === "ADMIN" ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  const close = () => setOpen(false);

  const userChip = user ? (
    <div className="user-chip">
      <Link href="/painel" className="user-chip-link" onClick={close}>
        <Avatar name={user.name} color={user.partyColor} size="sm" photoUrl={user.photoUrl} />
        <span className="user-chip-text">
          <strong>{firstName(user.name)}</strong>
          <small>
            {user.role === "ADMIN"
              ? "Administrador"
              : `${ROLE_INFO[user.role].shortLabel}${user.partySigla ? ` · ${user.partySigla}` : ""}`}
          </small>
        </span>
      </Link>
      <form action={logout}>
        <button type="submit" className="icon-btn" aria-label="Sair da conta" title="Sair da conta">
          <Icon name="logout" size={17} />
        </button>
      </form>
    </div>
  ) : null;

  return (
    <>
      <div className="topline">
        <div className="container topline-inner">
          <span>República Federativa de Brookhaven</span>
          <span className="topline-right">Simulação legislativa · Roleplay</span>
        </div>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Logo />
          <nav className="main-nav" aria-label="Navegação principal">
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link${isActive(pathname, item.href) ? " active" : ""}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            {user ? (
              userChip
            ) : (
              <>
                <Link href="/login" className="header-login">
                  Entrar
                </Link>
                <Link href="/registro" className="btn btn-gold btn-sm">
                  Criar conta
                </Link>
              </>
            )}
          </div>
          <button
            type="button"
            className="menu-toggle"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name={open ? "x" : "menu"} size={22} />
          </button>
        </div>
        {open && (
          <div id="mobile-menu" className="mobile-panel">
            <div className="container">
              <nav className="mobile-nav" aria-label="Navegação móvel">
                {links.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`mobile-link${isActive(pathname, item.href) ? " active" : ""}`}
                    onClick={close}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
              <div className="mobile-actions">
                {user ? (
                  <>
                    <Link href="/painel" className="btn btn-outline-light btn-block" onClick={close}>
                      Meu painel
                    </Link>
                    <form action={logout} className="mobile-logout">
                      <button type="submit" className="btn btn-gold btn-block">
                        Sair da conta
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <Link href="/login" className="btn btn-outline-light btn-block" onClick={close}>
                      Entrar
                    </Link>
                    <Link href="/registro" className="btn btn-gold btn-block" onClick={close}>
                      Criar conta
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>
    </>
  );
}

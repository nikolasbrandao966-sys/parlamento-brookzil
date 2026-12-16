"use client";

import { useState } from "react";
import Link from "next/link";
import { login } from "@/app/actions/auth";
import { DEMO_ACCOUNTS } from "@/lib/constants";
import { Icon } from "./Icon";

export function LoginForm({ initialEmail = "", next = "/painel" }: { initialEmail?: string; next?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [filled, setFilled] = useState("");

  const fillDemo = (accountEmail: string, accountPassword: string) => {
    setEmail(accountEmail);
    setPassword(accountPassword);
    setFilled(accountEmail);
  };

  return (
    <div className="auth-wrap">
      <section className="card auth-card">
        <span className="eyebrow">Acesso parlamentar</span>
        <h1 className="auth-title">Entre no Parlamento</h1>
        <p className="auth-sub">
          Use seu e-mail e senha. Contas novas só entram depois que o administrador aprovar o cadastro.
        </p>

        <form action={login} className="auth-form">
          <input type="hidden" name="next" value={next} />
          <div className="field">
            <label htmlFor="login-email">E-mail institucional</label>
            <input
              id="login-email"
              name="email"
              type="email"
              className="input"
              placeholder="nome@brookzil.gov"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">Senha</label>
            <input
              id="login-password"
              name="password"
              type="password"
              className="input"
              placeholder="Sua senha"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-lg btn-block">
            Entrar no Parlamento <Icon name="arrow-right" />
          </button>
        </form>

        <p className="auth-foot">
          Ainda não tem conta? <Link href="/registro">Solicite sua filiação parlamentar</Link>.
        </p>
      </section>

      <aside className="demo-panel">
        <span className="eyebrow eyebrow-light">Ambiente de demonstração</span>
        <h2>Contas para testar</h2>
        <p className="demo-lead">
          Clique em <strong>Preencher</strong> para carregar o acesso e depois entre. Todas as contas
          parlamentares de teste usam a senha <code>demo1234</code>.
        </p>
        <ul className="demo-list">
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.email} className="demo-account">
              <div className="demo-account-info">
                <strong>{account.label}</strong>
                <span>{account.description}</span>
                <code>
                  {account.email} · {account.password}
                </code>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${filled === account.email ? "btn-gold" : "btn-outline-light"}`}
                onClick={() => fillDemo(account.email, account.password)}
              >
                {filled === account.email ? "Preenchido" : "Preencher"}
              </button>
            </li>
          ))}
        </ul>
        <p className="demo-note">
          Dica: depois de entrar, altere sua senha no Painel. O administrador aprova contas pendentes
          em <strong>Admin</strong>.
        </p>
      </aside>
    </div>
  );
}

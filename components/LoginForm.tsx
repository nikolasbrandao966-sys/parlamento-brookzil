"use client";

import { useState } from "react";
import Link from "next/link";
import { login } from "@/app/actions/auth";
import { Icon } from "./Icon";

export function LoginForm({ initialEmail = "", next = "/painel" }: { initialEmail?: string; next?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 520px)", justifyContent: "center" }}>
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
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/Icon";
import { Flash } from "@/components/Notice";
import { register } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { PARLIAMENTARY_ROLES, ROLE_INFO, UFS, UF_NAMES, MIN_PASSWORD_LENGTH } from "@/lib/constants";
import { listParties } from "@/lib/data";

export const metadata: Metadata = { title: "Criar conta parlamentar" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await getCurrentUser();
  if (user) redirect("/painel");

  const sp = await searchParams;
  const parties = await listParties();
  const defaultRole = first(sp.cargo) ?? "";
  const defaultParty = first(sp.partido) ?? "";
  const defaultUf = first(sp.uf) ?? "";

  return (
    <>
      <section className="page-banner compact-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <span>Criar conta</span>
          </div>
          <h1>Candidate-se a uma cadeira</h1>
          <p>
            Escolha se você será Deputado Federal, Senador ou Deputado Estadual. O administrador do
            Parlamento analisa cada cadastro antes de liberar o acesso.
          </p>
        </div>
      </section>

      <div className="container page-body">
        <Flash erro={first(sp.erro)} />

        <div className="auth-wrap">
          <section className="card auth-card">
            <span className="eyebrow">Cadastro parlamentar</span>
            <h2 className="auth-title">Seus dados</h2>
            <p className="auth-sub">
              Todos os campos com <span aria-hidden="true">*</span> são obrigatórios. Use dados que
              façam sentido para o seu personagem no roleplay.
            </p>

            <form action={register} className="auth-form">
              <div className="field">
                <label htmlFor="reg-name">Nome completo *</label>
                <input
                  id="reg-name"
                  name="name"
                  type="text"
                  className="input"
                  placeholder="Ex.: Ana Beatriz Souza"
                  minLength={3}
                  maxLength={100}
                  autoComplete="name"
                  required
                  defaultValue={first(sp.nome) ?? ""}
                />
              </div>

              <div className="field">
                <label htmlFor="reg-email">E-mail institucional *</label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  className="input"
                  placeholder="nome@brookzil.gov"
                  autoComplete="email"
                  maxLength={160}
                  required
                  defaultValue={first(sp.email) ?? ""}
                />
                <span className="field-hint">Será usado para entrar na plataforma.</span>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="reg-password">Senha *</label>
                  <input
                    id="reg-password"
                    name="password"
                    type="password"
                    className="input"
                    placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
                    minLength={MIN_PASSWORD_LENGTH}
                    autoComplete="new-password"
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="reg-confirm">Confirmar senha *</label>
                  <input
                    id="reg-confirm"
                    name="confirm"
                    type="password"
                    className="input"
                    placeholder="Repita a senha"
                    minLength={MIN_PASSWORD_LENGTH}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="reg-role">Cargo parlamentar *</label>
                <select
                  id="reg-role"
                  name="role"
                  className="select"
                  required
                  defaultValue={defaultRole}
                >
                  <option value="" disabled>
                    Selecione o cargo
                  </option>
                  {PARLIAMENTARY_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {ROLE_INFO[role].label}
                    </option>
                  ))}
                </select>
                <span className="field-hint">
                  Deputados Federais atuam na Câmara, Senadores no Senado e Deputados Estaduais na
                  Assembleia Legislativa.
                </span>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="reg-party">Partido de filiação</label>
                  <select
                    id="reg-party"
                    name="partyId"
                    className="select"
                    defaultValue={defaultParty}
                  >
                    <option value="">Sem partido por enquanto</option>
                    {parties.map((party) => (
                      <option key={party.id} value={party.id}>
                        {party.sigla} · {party.name}
                      </option>
                    ))}
                  </select>
                  <span className="field-hint">
                    A filiação é confirmada junto com a aprovação da conta, ou depois pelo líder.
                  </span>
                </div>
                <div className="field">
                  <label htmlFor="reg-state">Unidade federativa (UF) *</label>
                  <select
                    id="reg-state"
                    name="state"
                    className="select"
                    required
                    defaultValue={defaultUf}
                  >
                    <option value="" disabled>
                      Selecione o estado
                    </option>
                    {UFS.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf} · {UF_NAMES[uf]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <label htmlFor="reg-bio">Biografia política</label>
                <textarea
                  id="reg-bio"
                  name="bio"
                  className="textarea"
                  placeholder="Conte em poucas linhas sua trajetória, suas bandeiras e o que pretende defender no Parlamento."
                  maxLength={600}
                  rows={4}
                  defaultValue={first(sp.bio) ?? ""}
                />
                <span className="field-hint">Máximo de 600 caracteres. Aparece no seu perfil e nos partidos.</span>
              </div>

              <button type="submit" className="btn btn-primary btn-lg btn-block">
                Enviar solicitação de conta <Icon name="arrow-right" />
              </button>
            </form>

            <p className="auth-foot">
              Já tem uma conta aprovada? <Link href="/login">Entrar no Parlamento</Link>.
            </p>
          </section>

          <aside className="register-aside">
            <div className="card card-pad">
              <span className="eyebrow">Depois do cadastro</span>
              <h2 className="aside-title">Como funciona a aprovação</h2>
              <ol className="side-steps">
                <li>
                  <strong>1. Envie seus dados</strong>
                  <span>Sua conta fica com o status “aguardando aprovação”.</span>
                </li>
                <li>
                  <strong>2. O administrador analisa</strong>
                  <span>Ele pode aprovar ou rejeitar o cadastro na área Admin.</span>
                </li>
                <li>
                  <strong>3. Entre e comece o mandato</strong>
                  <span>
                    Com a conta ativa, você propõe matérias, vota, pode se candidatar à Mesa e pedir
                    troca de partido.
                  </span>
                </li>
              </ol>
            </div>

            <div className="card card-pad aside-highlight">
              <span className="eyebrow">O que você poderá fazer</span>
              <ul className="check-list">
                <li>
                  <Icon name="check" size={16} /> Propor PL, PLP, PEC, emendas e requerimentos
                </li>
                <li>
                  <Icon name="check" size={16} /> Poupar rascunhos e protocolar quando quiser
                </li>
                <li>
                  <Icon name="check" size={16} /> Pautar projetos se eleito Presidente ou Vice
                </li>
                <li>
                  <Icon name="check" size={16} /> Disputar a Mesa Diretora da sua casa
                </li>
                <li>
                  <Icon name="check" size={16} /> Liderar seu partido e decidir filiações
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { Flash } from "@/components/Notice";
import { createProposal } from "@/app/actions/proposals";
import { requireParliamentarian } from "@/lib/auth";
import {
  HOUSE_INFO,
  PROPOSAL_TYPES,
  ROLE_INFO,
  TYPE_INFO,
  houseForRole,
} from "@/lib/constants";

export const metadata: Metadata = { title: "Nova proposição" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NewProposalPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireParliamentarian("/proposicoes/nova");
  const sp = await searchParams;
  const house = houseForRole(user.role);
  if (!house) {
    return null;
  }
  const houseInfo = HOUSE_INFO[house];
  const isState = house === "ASSEMBLEIA";

  return (
    <>
      <section className="page-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <Link href="/proposicoes">Proposições</Link>
            <span>/</span>
            <span>Nova</span>
          </div>
          <h1>Apresentar proposição</h1>
          <p>
            Você está apresentando como <strong>{ROLE_INFO[user.role].label}</strong>
            {user.partySigla ? ` pelo ${user.partySigla}` : " sem partido"}. A matéria será registrada
            na {houseInfo.name} e receberá numeração automática.
          </p>
        </div>
      </section>

      <div className="container page-body">
        <Flash erro={first(sp.erro)} />

        <div className="compose-grid">
          <form action={createProposal} className="card card-pad-lg compose-form">
            <div className="form-section-head">
              <span className="eyebrow">Identificação</span>
              <h2 className="form-title">Dados da proposição</h2>
            </div>

            <div className="field">
              <label htmlFor="prop-type">Tipo de proposição *</label>
              <select id="prop-type" name="type" className="select" defaultValue="PL" required>
                {PROPOSAL_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type} · {TYPE_INFO[type].label}
                  </option>
                ))}
              </select>
              <span className="field-hint">
                O tipo define a regra de aprovação e a tramitação. PECs exigem 3/5 dos votos em cada
                casa.
              </span>
            </div>

            <div className="field">
              <label htmlFor="prop-title">Título *</label>
              <input
                id="prop-title"
                name="title"
                type="text"
                className="input"
                placeholder="Ex.: Política Nacional de Habitação Acessível"
                minLength={4}
                maxLength={180}
                required
              />
              <span className="field-hint">
                Até 180 caracteres. Para protocolar, o título precisa ter pelo menos 8 caracteres.
              </span>
            </div>

            <div className="field">
              <label htmlFor="prop-summary">Ementa *</label>
              <textarea
                id="prop-summary"
                name="summary"
                className="textarea textarea-short"
                placeholder="Resuma em poucas linhas o que a proposição faz."
                minLength={10}
                maxLength={700}
                rows={3}
                required
              />
              <span className="field-hint">
                Até 700 caracteres. A ementa aparece nos cards e nos resultados de busca.
              </span>
            </div>

            <div className="form-section-head form-section-gap">
              <span className="eyebrow">Conteúdo</span>
              <h2 className="form-title">Texto da proposição</h2>
            </div>

            <div className="field">
              <label htmlFor="prop-text">Texto articulado *</label>
              <textarea
                id="prop-text"
                name="text"
                className="textarea textarea-tall"
                placeholder={
                  "Art. 1º Fica instituído...\n\nArt. 2º Para os fins desta Lei...\n\nArt. 3º Esta Lei entra em vigor na data de sua publicação."
                }
                minLength={20}
                maxLength={40000}
                rows={16}
                required
              />
              <span className="field-hint">
                Separe os artigos com uma linha em branco. Para protocolar, escreva pelo menos 50
                caracteres.
              </span>
            </div>

            <div className="field">
              <label htmlFor="prop-justification">Justificativa</label>
              <textarea
                id="prop-justification"
                name="justification"
                className="textarea"
                placeholder="Explique por que a proposição é necessária, quais problemas resolve e quais são os impactos esperados."
                maxLength={6000}
                rows={6}
              />
              <span className="field-hint">
                Recomendada. Para protocolar, escreva pelo menos 10 caracteres. Máximo de 6.000.
              </span>
            </div>

            <div className="form-actions form-actions-sticky">
              <button type="submit" name="intent" value="PROTOCOLAR" className="btn btn-primary btn-lg">
                Protocolar proposição <Icon name="arrow-right" />
              </button>
              <button type="submit" name="intent" value="RASCUNHO" className="btn btn-outline btn-lg">
                Salvar como rascunho
              </button>
              <Link href="/proposicoes" className="btn btn-ghost">
                Cancelar
              </Link>
            </div>
          </form>

          <aside className="compose-aside">
            <div className="card card-pad">
              <span className="eyebrow">Trâmite nesta casa</span>
              <h2 className="aside-title">
                {isState ? "Turno único na Assembleia" : "Casa de origem e casa revisora"}
              </h2>
              <p className="aside-text">
                {isState
                  ? "Na Assembleia Legislativa, todas as matérias são votadas em turno único. Se aprovadas, são promulgadas ou publicadas como lei estadual."
                  : "Projetos de lei, leis complementares, PECs e emendas parlamentares passam pela casa de origem e, se aprovados, seguem para revisão da outra casa federal. Requerimentos são votados somente na origem."}
              </p>
              <ul className="rule-list">
                <li>
                  <Icon name="check" size={16} />
                  <span>
                    <strong>Quórum:</strong> maioria dos membros ativos da casa precisa registrar
                    voto.
                  </span>
                </li>
                <li>
                  <Icon name="check" size={16} />
                  <span>
                    <strong>Maioria simples:</strong> mais votos Sim do que Não entre os votos
                    registrados.
                  </span>
                </li>
                <li>
                  <Icon name="check" size={16} />
                  <span>
                    <strong>PEC:</strong> exige 3/5 dos membros da casa votando Sim em cada casa.
                  </span>
                </li>
              </ul>
            </div>

            <div className="card card-pad aside-highlight">
              <span className="eyebrow">Depois de protocolar</span>
              <ol className="side-steps">
                <li>
                  <strong>1. Fica protocolada</strong>
                  <span>A matéria aguarda a Presidência da casa incluir na pauta.</span>
                </li>
                <li>
                  <strong>2. Entra em pauta</strong>
                  <span>O Presidente ou Vice define a data da sessão.</span>
                </li>
                <li>
                  <strong>3. Votação nominal</strong>
                  <span>
                    Todos os parlamentares da casa votam. Você também pode votar na sua própria
                    proposição.
                  </span>
                </li>
              </ol>
            </div>

            <div className="card card-pad aside-tip">
              <Icon name="info" size={18} />
              <p>
                Você pode salvar como rascunho e continuar depois. Só o autor vê rascunhos, e eles só
                ficam públicos depois de protocolados.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

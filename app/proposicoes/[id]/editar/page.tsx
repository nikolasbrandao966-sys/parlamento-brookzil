import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { updateProposal } from "@/app/actions/proposals";
import { Icon } from "@/components/Icon";
import { Flash } from "@/components/Notice";
import { getCurrentUser } from "@/lib/auth";
import { TYPE_INFO } from "@/lib/constants";
import { getProposal } from "@/lib/data";
import { parsePositiveInt } from "@/lib/format";

export const metadata: Metadata = { title: "Editar rascunho" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function EditProposalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id: rawId } = await params;
  const proposalId = parsePositiveInt(rawId);
  if (!proposalId) notFound();

  const proposal = await getProposal(proposalId);
  if (!proposal) notFound();

  const user = await getCurrentUser();
  const detailPath = `/proposicoes/${proposal.id}`;
  if (!user) {
    redirect(`/login?erro=${encodeURIComponent("Faça login para editar o rascunho.")}&next=${encodeURIComponent(`${detailPath}/editar`)}`);
  }
  if (proposal.author_id !== user!.id) {
    redirect(`/proposicoes/${proposal.id}?erro=${encodeURIComponent("Somente o autor pode editar esta proposição.")}`);
  }
  if (proposal.status !== "RASCUNHO") {
    redirect(`/proposicoes/${proposal.id}?erro=${encodeURIComponent("Somente rascunhos podem ser editados.")}`);
  }

  const sp = await searchParams;

  return (
    <>
      <section className="page-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <Link href="/proposicoes">Proposições</Link>
            <span>/</span>
            <Link href={detailPath}>
              {proposal.type} {proposal.number}/{proposal.year}
            </Link>
            <span>/</span>
            <span>Editar</span>
          </div>
          <div className="proposal-banner-tags">
            <span className="badge code-badge">
              {proposal.type} {proposal.number}/{proposal.year}
            </span>
            <span className="badge tone-neutral">Rascunho</span>
            <span className="badge tone-gold">{TYPE_INFO[proposal.type].label}</span>
          </div>
          <h1>Editar rascunho</h1>
          <p>
            Atualize o texto, salve novamente como rascunho ou protocole quando a matéria estiver
            pronta para ir à pauta.
          </p>
        </div>
      </section>

      <div className="container page-body">
        <Flash erro={first(sp.erro)} />

        <div className="compose-grid">
          <form action={updateProposal} className="card card-pad-lg compose-form">
            <input type="hidden" name="proposalId" value={proposal.id} />

            <div className="form-section-head">
              <span className="eyebrow">Identificação</span>
              <h2 className="form-title">Dados da proposição</h2>
            </div>

            <div className="field">
              <span className="field-label">Tipo de proposição</span>
              <div className="readonly-box">
                <strong>
                  {proposal.type} · {TYPE_INFO[proposal.type].label}
                </strong>
                <span>O tipo não pode ser alterado depois que a numeração foi reservada.</span>
              </div>
            </div>

            <div className="field">
              <label htmlFor="edit-title">Título *</label>
              <input
                id="edit-title"
                name="title"
                type="text"
                className="input"
                minLength={4}
                maxLength={180}
                required
                defaultValue={proposal.title}
              />
              <span className="field-hint">
                Até 180 caracteres. Para protocolar, são necessários pelo menos 8.
              </span>
            </div>

            <div className="field">
              <label htmlFor="edit-summary">Ementa *</label>
              <textarea
                id="edit-summary"
                name="summary"
                className="textarea textarea-short"
                minLength={10}
                maxLength={700}
                rows={3}
                required
                defaultValue={proposal.summary}
              />
              <span className="field-hint">Até 700 caracteres.</span>
            </div>

            <div className="form-section-head form-section-gap">
              <span className="eyebrow">Conteúdo</span>
              <h2 className="form-title">Texto da proposição</h2>
            </div>

            <div className="field">
              <label htmlFor="edit-text">Texto articulado *</label>
              <textarea
                id="edit-text"
                name="text"
                className="textarea textarea-tall"
                minLength={20}
                maxLength={40000}
                rows={16}
                required
                defaultValue={proposal.text}
              />
              <span className="field-hint">
                Separe os artigos com uma linha em branco. Para protocolar, são necessários pelo menos
                50 caracteres.
              </span>
            </div>

            <div className="field">
              <label htmlFor="edit-justification">Justificativa</label>
              <textarea
                id="edit-justification"
                name="justification"
                className="textarea"
                maxLength={6000}
                rows={6}
                defaultValue={proposal.justification}
              />
              <span className="field-hint">
                Para protocolar, a justificativa precisa ter pelo menos 10 caracteres.
              </span>
            </div>

            <div className="form-actions form-actions-sticky">
              <button type="submit" name="intent" value="PROTOCOLAR" className="btn btn-primary btn-lg">
                Salvar e protocolar <Icon name="arrow-right" />
              </button>
              <button type="submit" name="intent" value="RASCUNHO" className="btn btn-outline btn-lg">
                Salvar rascunho
              </button>
              <Link href={detailPath} className="btn btn-ghost">
                Cancelar
              </Link>
            </div>
          </form>

          <aside className="compose-aside">
            <div className="card card-pad">
              <span className="eyebrow">Checklist para protocolar</span>
              <h2 className="aside-title">Antes de enviar à Mesa</h2>
              <ul className="check-list">
                <li>
                  <Icon name="check" size={16} /> Título com pelo menos 8 caracteres
                </li>
                <li>
                  <Icon name="check" size={16} /> Ementa com pelo menos 20 caracteres
                </li>
                <li>
                  <Icon name="check" size={16} /> Texto articulado com pelo menos 50 caracteres
                </li>
                <li>
                  <Icon name="check" size={16} /> Justificativa com pelo menos 10 caracteres
                </li>
              </ul>
              <p className="aside-text">
                Depois de protocolada, a matéria não pode mais ser editada pelo autor. Ela fica
                pública e aguarda a Presidência da casa incluí-la na pauta.
              </p>
            </div>

            <div className="card card-pad aside-highlight">
              <span className="eyebrow">Numeração reservada</span>
              <p className="aside-text">
                Esta proposição já está registrada como{" "}
                <strong>
                  {proposal.type} {proposal.number}/{proposal.year}
                </strong>
                . Ao protocolar, esse número será usado na pauta, nas votações e na publicação.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

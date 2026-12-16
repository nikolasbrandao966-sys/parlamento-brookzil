import Link from "next/link";
import { Icon } from "@/components/Icon";

export default function NotFound() {
  return (
    <section className="not-found">
      <div className="container not-found-inner">
        <span className="eyebrow">Erro 404</span>
        <h1>Esta página não foi encontrada.</h1>
        <p>
          O documento pode ter sido arquivado, retirado de pauta ou nunca existiu. Volte ao início e
          continue navegando pelo Parlamento.
        </p>
        <div className="not-found-actions">
          <Link href="/" className="btn btn-primary">
            Voltar ao início <Icon name="arrow-right" />
          </Link>
          <Link href="/proposicoes" className="btn btn-outline">
            Ver proposições
          </Link>
        </div>
      </div>
    </section>
  );
}

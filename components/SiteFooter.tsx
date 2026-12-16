import Link from "next/link";
import { Logo } from "./Logo";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Logo />
          <p>
            Uma simulação completa do processo legislativo de Brookhaven: partidos, proposições,
            plenário, votações e eleições da Mesa Diretora.
          </p>
        </div>
        <div className="footer-col">
          <h3>Parlamento</h3>
          <Link href="/proposicoes">Proposições</Link>
          <Link href="/plenario">Plenário e pauta</Link>
          <Link href="/eleicoes">Eleições da Mesa</Link>
          <Link href="/partidos">Partidos políticos</Link>
        </div>
        <div className="footer-col">
          <h3>Participação</h3>
          <Link href="/registro">Criar conta parlamentar</Link>
          <Link href="/login">Entrar</Link>
          <Link href="/painel">Meu painel</Link>
          <Link href="/admin">Área do administrador</Link>
        </div>
        <div className="footer-col footer-about">
          <h3>Casas legislativas</h3>
          <p>Câmara dos Deputados</p>
          <p>Senado Federal</p>
          <p>Assembleia Legislativa</p>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} Parlamento Brookzil — RP Político — Brookhaven.</span>
        <span>Projeto de simulação para roleplay. Não possui vínculo com instituições reais.</span>
      </div>
    </footer>
  );
}

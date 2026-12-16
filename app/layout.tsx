import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Parlamento Brookzil — RP Político — Brookhaven",
    template: "%s · Parlamento Brookzil",
  },
  description:
    "Simulação legislativa completa de Brookhaven: Câmara dos Deputados, Senado Federal e Assembleia Legislativa, com partidos, proposições, emendas, votações e eleições da Mesa Diretora.",
  applicationName: "Parlamento Brookzil",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="pt-BR">
      <body>
        <SiteHeader user={user} />
        <main className="site-main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { Flash } from "@/components/Notice";
import { getCurrentUser } from "@/lib/auth";
import { safeRedirectPath } from "@/lib/format";

export const metadata: Metadata = { title: "Entrar" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  let next = safeRedirectPath(first(sp.next), "/painel");
  if (next === "/login" || next.startsWith("/login?") || next.startsWith("/registro")) next = "/painel";

  const user = await getCurrentUser();
  if (user) redirect(next);

  const initialEmail = first(sp.email) ?? "";

  return (
    <>
      <section className="page-banner compact-banner">
        <div className="container">
          <div className="breadcrumbs">
            <Link href="/">Início</Link>
            <span>/</span>
            <span>Entrar</span>
          </div>
          <h1>Acesse o Parlamento</h1>
          <p>
            O voto é pessoal e nominal. Entre com sua conta aprovada para propor, pautar, votar e
            disputar eleições internas.
          </p>
        </div>
      </section>
      <div className="container page-body">
        <Flash sucesso={first(sp.sucesso)} erro={first(sp.erro)} />
        <LoginForm initialEmail={initialEmail} next={next} />
      </div>
    </>
  );
}

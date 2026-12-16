import type { ReactNode } from "react";

export function Notice({
  kind,
  children,
}: {
  kind: "sucesso" | "erro" | "info";
  children: ReactNode;
}) {
  return (
    <div className={`notice notice-${kind}`} role={kind === "erro" ? "alert" : "status"}>
      <span className="notice-mark" aria-hidden="true">
        {kind === "sucesso" ? "✓" : kind === "erro" ? "!" : "i"}
      </span>
      <div className="notice-body">{children}</div>
    </div>
  );
}

export function Flash({ sucesso, erro }: { sucesso?: string; erro?: string }) {
  if (!sucesso && !erro) return null;
  return (
    <>
      {sucesso && <Notice kind="sucesso">{sucesso}</Notice>}
      {erro && <Notice kind="erro">{erro}</Notice>}
    </>
  );
}

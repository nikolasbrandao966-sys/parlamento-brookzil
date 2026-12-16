import { redirect } from "next/navigation";

export type NoticeKind = "sucesso" | "erro";

/** Adds a feedback message to a local path, preserving existing query parameters. */
export function withMessage(path: string, kind: NoticeKind, message: string): string {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${kind}=${encodeURIComponent(message)}`;
}

export function redirectWithSuccess(path: string, message: string): never {
  redirect(withMessage(path, "sucesso", message));
}

export function redirectWithError(path: string, message: string): never {
  redirect(withMessage(path, "erro", message));
}

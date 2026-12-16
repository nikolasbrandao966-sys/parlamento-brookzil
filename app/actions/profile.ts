"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { run } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formText } from "@/lib/forms";

// Fotos são recortadas e otimizadas no navegador (máx. 512 px, JPEG). Este limite cobre o data URL.
const MAX_PHOTO_DATA_LENGTH = 450_000;
const PHOTO_DATA_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

function backToProfile(params: Record<string, string>): never {
  revalidatePath("/", "layout");
  const query = new URLSearchParams(params);
  redirect(`/painel?${query.toString()}#foto`);
}

export async function updateAvatar(formData: FormData): Promise<void> {
  const user = await requireUser("/painel#foto");
  const intent = formText(formData, "intent");

  if (intent === "REMOVER") {
    await run("UPDATE users SET photo_url = NULL WHERE id = ?", user.id);
    backToProfile({ sucesso: "Foto de perfil removida." });
  }

  const photoData = formText(formData, "photoData");
  if (!photoData) {
    backToProfile({ erro: "Escolha uma imagem antes de salvar a foto." });
  }
  if (photoData.length > MAX_PHOTO_DATA_LENGTH) {
    backToProfile({ erro: "A imagem ficou muito grande. Escolha uma foto menor." });
  }
  if (!PHOTO_DATA_PATTERN.test(photoData)) {
    backToProfile({ erro: "Formato de imagem inválido. Use uma foto JPG, PNG ou WebP." });
  }

  await run("UPDATE users SET photo_url = ? WHERE id = ?", photoData, user.id);
  backToProfile({ sucesso: "Foto de perfil atualizada." });
}

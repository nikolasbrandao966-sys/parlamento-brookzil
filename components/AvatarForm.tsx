"use client";

import { useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { updateAvatar } from "@/app/actions/profile";
import { Avatar } from "./Badges";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const OUTPUT_SIZE = 512;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Não foi possível ler a imagem."));
    };
    image.src = objectUrl;
  });
}

async function makeSquarePhoto(file: File): Promise<string> {
  const image = await loadImage(file);
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  if (!side) throw new Error("A imagem não tem dimensões válidas.");

  const canvas = document.createElement("canvas");
  canvas.width = OUTPUT_SIZE;
  canvas.height = OUTPUT_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Seu navegador não permitiu preparar a imagem.");

  ctx.fillStyle = "#ebe6d8";
  ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    image,
    (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2,
    side,
    side,
    0,
    0,
    OUTPUT_SIZE,
    OUTPUT_SIZE,
  );
  return canvas.toDataURL("image/jpeg", 0.82);
}

export function AvatarForm({
  name,
  color,
  photoUrl,
}: {
  name: string;
  color?: string | null;
  photoUrl?: string | null;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const baseline = photoUrl ?? "";
  const [preview, setPreview] = useState(baseline);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dirty = preview !== baseline;
  const hasPhoto = Boolean(preview || baseline);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Use uma foto JPG, PNG ou WebP.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("A foto deve ter no máximo 10 MB.");
      return;
    }

    try {
      const dataUrl = await makeSquarePhoto(file);
      if (dataUrl.length > 440_000) {
        setError("A foto ficou muito grande depois de otimizada. Escolha outra imagem.");
        return;
      }
      setPreview(dataUrl);
      setSubmitting(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar a foto.");
    }
  }

  function cancelChange() {
    setPreview(baseline);
    setError(null);
    setSubmitting(false);
  }

  function handleSubmit(_event: FormEvent<HTMLFormElement>) {
    setSubmitting(true);
  }

  return (
    <form action={updateAvatar} className="avatar-form" onSubmit={handleSubmit}>
      <div className="avatar-form-row">
        <div className="avatar-form-preview">
          <Avatar name={name} color={color} size="lg" photoUrl={preview || null} />
        </div>
        <div className="avatar-form-controls">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="avatar-file-input"
            onChange={handleFileChange}
          />
          <label htmlFor={inputId} className="btn btn-outline btn-sm avatar-choose-btn">
            {hasPhoto ? "Trocar foto" : "Escolher foto"}
          </label>
          {dirty && preview && (
            <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
              {submitting ? "Salvando..." : "Salvar foto"}
            </button>
          )}
          {dirty && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={cancelChange} disabled={submitting}>
              Cancelar
            </button>
          )}
          {!dirty && baseline && (
            <button
              type="submit"
              name="intent"
              value="REMOVER"
              className="btn btn-ghost btn-sm"
              disabled={submitting}
            >
              Remover foto
            </button>
          )}
          <input type="hidden" name="photoData" value={preview} />
        </div>
      </div>
      <p className={`field-hint avatar-form-hint${error ? " avatar-error" : ""}`} role={error ? "alert" : undefined}>
        {error ?? "JPG, PNG ou WebP. A foto é recortada em quadrado e otimizada automaticamente."}
      </p>
    </form>
  );
}

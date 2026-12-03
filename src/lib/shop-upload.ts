// Upload da Splash Art (capa 16:9) de bundles, feito pelo Admin.
// Usa o bucket "shop-featured" (escrita só para admin, leitura autenticada),
// o mesmo da Vitrine, e devolve uma URL assinada de longa duração.
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "shop-featured";
const SIGN_EXPIRY_SECONDS = 60 * 60 * 24 * 365 * 10; // ~10 anos
const PREFIX = "bundles";

export const SPLASH_MAX_WIDTH = 2400;
export const SPLASH_MAX_HEIGHT = 1200;
const COMPRESS_ABOVE_BYTES = 1024 * 1024; // 1 MB
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export function isAcceptedImage(file: File): boolean {
  return ACCEPTED.includes(file.type);
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível ler a imagem."));
    };
    img.src = url;
  });
}

/**
 * Reduz a imagem para caber em 2400×1200 e recomprime em JPEG quando ela
 * passa de 1 MB ou das dimensões máximas. Imagens pequenas seguem intactas.
 */
export async function compressSplash(file: File): Promise<File> {
  const img = await loadImage(file);
  const scale = Math.min(
    1,
    SPLASH_MAX_WIDTH / img.naturalWidth,
    SPLASH_MAX_HEIGHT / img.naturalHeight,
  );
  if (scale === 1 && file.size <= COMPRESS_ABOVE_BYTES) return file;

  const width = Math.round(img.naturalWidth * scale);
  const height = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  // Fundo escuro para PNGs com transparência (JPEG não tem alfa).
  ctx.fillStyle = "#14121c";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.86;
  let blob: Blob | null = null;
  for (let i = 0; i < 4; i += 1) {
    blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    if (!blob || blob.size <= COMPRESS_ABOVE_BYTES) break;
    quality -= 0.12;
  }
  if (!blob) return file;
  const base = file.name.replace(/\.[^.]+$/, "") || "splash";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
}

/** Comprime (se preciso), envia e devolve a URL assinada da capa. */
export async function uploadBundleSplash(bundleKey: string, file: File): Promise<string> {
  if (!isAcceptedImage(file)) throw new Error("Use uma imagem JPG, PNG ou WebP.");
  const ready = await compressSplash(file);
  const ext = ready.type === "image/png" ? "png" : ready.type === "image/webp" ? "webp" : "jpg";
  const safeKey = bundleKey.replace(/[^a-zA-Z0-9._-]/g, "_") || "novo";
  const key = `${PREFIX}/${safeKey}/splash-${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(key, ready, { upsert: false, contentType: ready.type });
  if (upErr) throw upErr;
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(key, SIGN_EXPIRY_SECONDS);
  if (error || !data?.signedUrl) throw error ?? new Error("Falha ao gerar a URL da imagem.");
  return data.signedUrl;
}

/** Apaga do storage uma capa enviada por aqui (ignora URLs de outra origem). */
export async function removeBundleSplashFile(url: string | null | undefined): Promise<void> {
  if (!url) return;
  const m = url.match(/\/shop-featured\/(bundles\/[^?]+)/);
  if (!m) return;
  await supabase.storage
    .from(BUCKET)
    .remove([decodeURIComponent(m[1])])
    .catch(() => undefined);
}

/** Lê a capa personalizada salva no payload de um bundle. */
export function payloadSplash(payload: unknown): string | null {
  const v = (payload as { splash_url?: unknown } | null)?.splash_url;
  return typeof v === "string" && v ? v : null;
}

/** Lê a arte de destaque (1:1) salva no payload de um bundle. */
export function payloadArt(payload: unknown): string | null {
  const v = (payload as { art_url?: unknown } | null)?.art_url;
  return typeof v === "string" && v ? v : null;
}

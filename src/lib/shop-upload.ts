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
  const m = url.match(/\/shop-featured\/((?:bundles|cosmetics)\/[^?]+)/);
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

/* ---------------------- Cosméticos criados no Admin ---------------------- */

const ART_MAX_SIDE = 1200;
const COSMETIC_PREFIX = "cosmetics";

/**
 * Arte transparente (PNG/WebP): reduz para no máximo 1200px no lado maior e
 * regrava em PNG, preservando a transparência. Pequenas seguem intactas.
 */
async function prepareTransparentArt(file: File): Promise<File> {
  const img = await loadImage(file);
  const scale = Math.min(1, ART_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  if (scale === 1 && file.size <= COMPRESS_ABOVE_BYTES) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) return file;
  const base = file.name.replace(/\.[^.]+$/, "") || "arte";
  return new File([blob], `${base}.png`, { type: "image/png" });
}

/**
 * Envia a arte de um cosmético para `shop-featured/cosmetics/<key>/`.
 * - "transparent": adereços e selos (PNG/WebP com fundo transparente).
 * - "wallpaper": fundo 16:9 da mesa de estudo (recomprimido como a capa).
 */
export async function uploadCosmeticArt(
  itemKey: string,
  file: File,
  kind: "transparent" | "wallpaper",
): Promise<string> {
  if (!isAcceptedImage(file)) throw new Error("Use uma imagem JPG, PNG ou WebP.");
  if (kind === "transparent" && file.type === "image/jpeg") {
    throw new Error("Use PNG ou WebP com fundo transparente.");
  }
  const ready = kind === "wallpaper" ? await compressSplash(file) : await prepareTransparentArt(file);
  const ext = ready.type === "image/png" ? "png" : ready.type === "image/webp" ? "webp" : "jpg";
  const safeKey = itemKey.replace(/[^a-zA-Z0-9._-]/g, "_") || "novo";
  const key = `${COSMETIC_PREFIX}/${safeKey}/${kind}-${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(key, ready, { upsert: false, contentType: ready.type });
  if (upErr) throw upErr;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(key, SIGN_EXPIRY_SECONDS);
  if (error || !data?.signedUrl) throw error ?? new Error("Falha ao gerar a URL da imagem.");
  return data.signedUrl;
}

/**
 * Mede a área visível (não transparente) de uma arte de chapéu/coroa para
 * sugerir o encaixe no avatar: a aba fica na base da área visível.
 * Valores em frações da imagem, no formato de HatFit.
 */
export async function measureHatFit(
  src: string,
): Promise<{ aspect: number; anchorX: number; anchorY: number; brimWidth: number }> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    el.src = src;
  });
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const fallback = { aspect: h / w, anchorX: 0.5, anchorY: 0.9, brimWidth: 0.9 };
  const scale = Math.min(1, 400 / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale));
  const ch = Math.max(1, Math.round(h * scale));
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return fallback;
  ctx.drawImage(img, 0, 0, cw, ch);
  let px: Uint8ClampedArray;
  try {
    px = ctx.getImageData(0, 0, cw, ch).data;
  } catch {
    return fallback;
  }
  const opaque = (x: number, y: number) => px[(y * cw + x) * 4 + 3] > 40;
  // A aba é a faixa horizontal mais larga e contínua da arte (o pompom ou
  // enfeites pendurados ficam de fora por não serem contínuos com ela).
  let bestY = -1;
  let bestX0 = 0;
  let bestX1 = -1;
  for (let y = 0; y < ch; y += 1) {
    let runStart = -1;
    for (let x = 0; x <= cw; x += 1) {
      const on = x < cw && opaque(x, y);
      if (on && runStart < 0) runStart = x;
      if (!on && runStart >= 0) {
        // >= prefere a linha mais baixa entre larguras iguais (base da aba).
        if (x - 1 - runStart >= bestX1 - bestX0) {
          bestY = y;
          bestX0 = runStart;
          bestX1 = x - 1;
        }
        runStart = -1;
      }
    }
  }
  if (bestY < 0) return fallback;
  const cx = Math.round((bestX0 + bestX1) / 2);
  // Desce pela coluna central até o fim da aba: é onde ela encosta na cabeça.
  let bottom = bestY;
  while (bottom + 1 < ch && opaque(cx, bottom + 1)) bottom += 1;
  return {
    aspect: h / w,
    anchorX: cx / cw,
    anchorY: (bottom + 1) / ch,
    brimWidth: (bestX1 - bestX0 + 1) / cw,
  };
}

/* --------------------------- Passe da Temporada -------------------------- */

/**
 * Artes do passe em `shop-featured/pass/<temporada>/`.
 * - "icon": ícone de prêmio (PNG/WebP transparente).
 * - "wallpaper": fundo da temporada ou splash de prêmio (16:9).
 */
export async function uploadPassArt(seasonId: string, name: string, file: File, kind: "icon" | "wallpaper"): Promise<string> {
  if (!isAcceptedImage(file)) throw new Error("Use uma imagem JPG, PNG ou WebP.");
  if (kind === "icon" && file.type === "image/jpeg") throw new Error("Ícone: use PNG ou WebP com fundo transparente.");
  const ready = kind === "wallpaper" ? await compressSplash(file) : await prepareTransparentArt(file);
  const ext = ready.type === "image/png" ? "png" : ready.type === "image/webp" ? "webp" : "jpg";
  const safe = (v: string) => v.replace(/[^a-zA-Z0-9._-]/g, "_") || "x";
  const key = `pass/${safe(seasonId)}/${safe(name)}-${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(key, ready, { upsert: false, contentType: ready.type });
  if (upErr) throw upErr;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(key, SIGN_EXPIRY_SECONDS);
  if (error || !data?.signedUrl) throw error ?? new Error("Falha ao gerar a URL da imagem.");
  return data.signedUrl;
}

/* --------------------------------- Início -------------------------------- */

/** Largura que basta em telas de alta densidade: cartaz ~200px, destaque ~1240px. */
const HOME_WIDTH = { tile: 640, hero: 1600 } as const;

/** Arte do Início em `shop-featured/home/`, reduzida e em WebP para a tela abrir rápido. */
export async function uploadHomeArt(name: string, file: File, kind: keyof typeof HOME_WIDTH): Promise<string> {
  if (!isAcceptedImage(file)) throw new Error("Use uma imagem JPG, PNG ou WebP.");
  const img = await loadImage(file);
  const scale = Math.min(1, HOME_WIDTH[kind] / img.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível ler a imagem.");
  ctx.fillStyle = "#0c0b10";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const encode = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.85));
  let blob = await encode("image/webp");
  // Safari não grava WebP e devolve PNG (pesado): cai para JPEG.
  if (blob?.type !== "image/webp") blob = await encode("image/jpeg");
  if (!blob) throw new Error("Não foi possível preparar a imagem.");
  const key = `home/${name.replace(/[^a-zA-Z0-9._-]/g, "_")}-${Date.now()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
  const { error: upErr } = await supabase.storage.from(BUCKET).upload(key, blob, { upsert: false, contentType: blob.type });
  if (upErr) throw upErr;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(key, SIGN_EXPIRY_SECONDS);
  if (error || !data?.signedUrl) throw error ?? new Error("Falha ao gerar a URL da imagem.");
  return data.signedUrl;
}

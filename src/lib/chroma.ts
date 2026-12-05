// Cromas — variações de cor de um cosmético criado no Admin (estilo Riot).
//
// Uma croma é um item próprio da loja (`payload.chroma_of` = id do original),
// com a arte e as cores já recoloridas. Assim todo o app desenha a croma como
// qualquer outro item, sem tratamento especial nos renderizadores.

export type ChromaShift = {
  /** giro de matiz, em graus (-180 a 180) */
  hue: number;
  /** multiplicador de saturação (0–2) */
  sat: number;
  /** multiplicador de brilho (0.5–1.5) */
  light: number;
};

export const NO_SHIFT: ChromaShift = { hue: 0, sat: 1, light: 1 };

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const conv = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [conv(h + 1 / 3), conv(h), conv(h - 1 / 3)].map((v) => Math.round(v * 255)) as [
    number,
    number,
    number,
  ];
}

function shiftRgb(r: number, g: number, b: number, s: ChromaShift): [number, number, number] {
  const [h, sat, l] = rgbToHsl(r, g, b);
  const nl = Math.max(0, Math.min(1, l * s.light));
  const ns = Math.max(0, Math.min(1, sat * s.sat));
  return hslToRgb(h + s.hue, ns, nl);
}

const hex2 = (n: number) => n.toString(16).padStart(2, "0");

/** Recolore uma cor #rrggbb (ou #rrggbbaa, mantendo o alfa). */
export function shiftHex(hex: string, s: ChromaShift): string {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const [r, g, b] = shiftRgb((n >> 16) & 255, (n >> 8) & 255, n & 255, s);
  return `#${hex2(r)}${hex2(g)}${hex2(b)}${m[2] ?? ""}`;
}

/** Recolore todas as cores (#hex) de uma config, em qualquer nível. */
export function recolorConfig<T>(value: T, s: ChromaShift): T {
  if (typeof value === "string") return shiftHex(value, s) as T;
  if (Array.isArray(value)) return value.map((v) => recolorConfig(v, s)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = recolorConfig(v, s);
    }
    return out as T;
  }
  return value;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível ler a arte original."));
    img.src = src;
  });
}

/**
 * Gera a arte recolorida. `maxSide` reduz para prévias rápidas; para salvar,
 * use o tamanho cheio. Fundo transparente é preservado (PNG).
 */
export async function recolorImage(
  src: string,
  s: ChromaShift,
  opts: { maxSide?: number; type?: "image/png" | "image/jpeg" } = {},
): Promise<Blob> {
  const img = await loadImage(src);
  const scale = Math.min(1, (opts.maxSide ?? Infinity) / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Seu navegador não conseguiu gerar a croma.");
  ctx.drawImage(img, 0, 0, w, h);
  let data: ImageData;
  try {
    data = ctx.getImageData(0, 0, w, h);
  } catch {
    throw new Error("A arte original não pôde ser lida (bloqueio de origem).");
  }
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    const [r, g, b] = shiftRgb(px[i], px[i + 1], px[i + 2], s);
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
  }
  ctx.putImageData(data, 0, 0);
  const type = opts.type ?? "image/png";
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.9));
  if (!blob) throw new Error("Falha ao gerar a imagem da croma.");
  return blob;
}

/** Chave da croma a partir do nome ("Dourada" → "dourada"). */
export function chromaSlug(name: string): string {
  return (
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 20) || "croma"
  );
}

// Admin — Cromas de um cosmético (variações de cor, estilo Riot).
// Gira a matiz / saturação / brilho da arte e das cores do item original,
// mostra a prévia ao vivo e salva cada croma como um item próprio da loja.
import { useEffect, useMemo, useRef, useState } from "react";
import { Droplets, Loader2, Trash2, X } from "lucide-react";
import {
  createChroma,
  deleteShopItem,
  listChromas,
  type ShopItem,
} from "@/lib/shop";
import { removeBundleSplashFile, uploadCosmeticArt } from "@/lib/shop-upload";
import {
  toDynamicCosmetic,
  upsertDynamicCosmetic,
  type DynamicCosmeticConfig,
} from "@/lib/cosmetic-registry";
import {
  NO_SHIFT,
  chromaSlug,
  recolorConfig,
  recolorImage,
  shiftHex,
  type ChromaShift,
} from "@/lib/chroma";
import { Preview } from "./CosmeticCreatorModal";

const LBL = "text-[11px] font-semibold uppercase tracking-wider text-foreground/60";
const INPUT =
  "mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none placeholder:text-foreground/40 focus:border-primary";

// Atalhos de variação (relativos às cores do original).
const QUICK: { label: string; shift: ChromaShift }[] = [
  { label: "Original", shift: NO_SHIFT },
  { label: "+60°", shift: { hue: 60, sat: 1, light: 1 } },
  { label: "+120°", shift: { hue: 120, sat: 1, light: 1 } },
  { label: "180°", shift: { hue: 180, sat: 1, light: 1 } },
  { label: "-120°", shift: { hue: -120, sat: 1, light: 1 } },
  { label: "-60°", shift: { hue: -60, sat: 1, light: 1 } },
  { label: "Sombria", shift: { hue: 0, sat: 0.7, light: 0.7 } },
  { label: "Pastel", shift: { hue: 0, sat: 0.55, light: 1.2 } },
];

export function ChromaManagerModal({ base, onClose }: { base: ShopItem; onClose: () => void }) {
  const dyn = useMemo(() => toDynamicCosmetic(base), [base]);
  const [chromas, setChromas] = useState<ShopItem[] | null>(null);
  const [shift, setShift] = useState<ChromaShift>({ hue: 120, sat: 1, light: 1 });
  const [name, setName] = useState("");
  const [price, setPrice] = useState("150");
  const [previewArt, setPreviewArt] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const lastUrl = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    listChromas(base.id)
      .then((rows) => alive && setChromas(rows))
      .catch(() => alive && setChromas([]));
    return () => {
      alive = false;
    };
  }, [base.id]);

  // Prévia da arte recolorida (reduzida, com pequeno atraso ao arrastar).
  useEffect(() => {
    const src = dyn?.artUrl;
    if (!src) return;
    let alive = true;
    setRendering(true);
    const t = setTimeout(() => {
      recolorImage(src, shift, { maxSide: 520 })
        .then((blob) => {
          if (!alive) return;
          const url = URL.createObjectURL(blob);
          if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
          lastUrl.current = url;
          setPreviewArt(url);
          setErr(null);
        })
        .catch((e) => alive && setErr(e instanceof Error ? e.message : "Falha na prévia."))
        .finally(() => alive && setRendering(false));
    }, 180);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [dyn?.artUrl, shift]);

  useEffect(
    () => () => {
      if (lastUrl.current) URL.revokeObjectURL(lastUrl.current);
    },
    [],
  );

  if (!dyn) return null;
  const config = recolorConfig(dyn.config, shift) as DynamicCosmeticConfig;
  const swatch = shiftHex(dyn.config.accent ?? "#a78bfa", shift);
  const mode = dyn.config.mode ?? "hat";

  async function save() {
    if (!dyn) return;
    setErr(null);
    const label = name.trim();
    if (!label) return setErr("Dê um nome à croma (ex.: Dourada).");
    const slug = chromaSlug(label);
    setSaving(true);
    let uploaded: string | null = null;
    try {
      if (dyn.artUrl) {
        const wallpaper = dyn.slot === "table" || dyn.slot === "player_card";
        const blob = await recolorImage(dyn.artUrl, shift, {
          type: wallpaper ? "image/jpeg" : "image/png",
        });
        const file = new File([blob], `${slug}.${wallpaper ? "jpg" : "png"}`, { type: blob.type });
        uploaded = await uploadCosmeticArt(
          `${dyn.key}_${slug}`,
          file,
          wallpaper ? "wallpaper" : "transparent",
        );
      }
      const item = await createChroma(base, {
        slug,
        name: label,
        swatch,
        price: Number(price) || 0,
        artUrl: uploaded,
        config: config as Record<string, unknown>,
      });
      const d = toDynamicCosmetic(item);
      if (d) upsertDynamicCosmetic(d);
      setChromas((list) => [...(list ?? []), item]);
      setName("");
    } catch (e) {
      if (uploaded) void removeBundleSplashFile(uploaded);
      setErr(e instanceof Error ? e.message : "Não foi possível criar a croma.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(it: ShopItem) {
    if (!window.confirm(`Apagar a croma "${it.name}"? Quem já comprou deixa de vê-la.`)) return;
    try {
      await deleteShopItem(it.id);
      void removeBundleSplashFile(String(it.payload?.art_url ?? ""));
      setChromas((list) => (list ?? []).filter((x) => x.id !== it.id));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não foi possível apagar.");
    }
  }

  return (
    <div
      className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="flex h-full w-full items-stretch justify-center sm:items-center sm:p-6">
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex h-full w-full flex-col overflow-hidden border-white/10 bg-[oklch(0.14_0.02_285)] shadow-2xl sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-3xl sm:border"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-4">
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold">Cromas · {base.name}</h3>
              <p className="text-[11px] text-foreground/50">
                Variações de cor — só quem tem o original pode comprar
              </p>
            </div>
            <button
              onClick={onClose}
              aria-label="Fechar"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-foreground/70 transition hover:bg-white/[0.1]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
            {/* Cromas existentes */}
            <section>
              <p className={LBL}>Cromas criadas</p>
              {chromas === null ? (
                <p className="mt-2 text-[12px] text-foreground/45">Carregando…</p>
              ) : chromas.length === 0 ? (
                <p className="mt-2 text-[12px] text-foreground/45">Nenhuma ainda.</p>
              ) : (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {chromas.map((c) => {
                    const sw = String((c.payload?.chroma as { swatch?: string } | undefined)?.swatch ?? "#888");
                    const nm = String((c.payload?.chroma as { name?: string } | undefined)?.name ?? c.name);
                    return (
                      <li
                        key={c.id}
                        className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-1.5"
                      >
                        <span className="h-6 w-6 rounded-full ring-2 ring-white/20" style={{ background: sw }} />
                        <span className="text-[12px] font-semibold">{nm}</span>
                        <span className="text-[11px] text-foreground/50">{c.price} ✦</span>
                        <button
                          onClick={() => void remove(c)}
                          aria-label={`Apagar croma ${nm}`}
                          className="grid h-7 w-7 place-items-center rounded-full text-red-300/80 hover:bg-red-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Nova croma */}
            <section className="grid gap-4 sm:grid-cols-[1fr_260px]">
              <div className="relative">
                <Preview
                  slot={dyn.slot}
                  art={dyn.artUrl ? previewArt ?? dyn.artUrl : null}
                  config={config}
                  name={name || base.name}
                  mode={mode}
                />
                {rendering && (
                  <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-white/60" />
                )}
              </div>
              <div className="space-y-3">
                <p className={LBL}>Nova croma</p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK.map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => setShift(q.shift)}
                      className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-semibold text-foreground/80 hover:bg-white/[0.08]"
                    >
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ background: shiftHex(dyn.config.accent ?? "#a78bfa", q.shift) }}
                      />
                      {q.label}
                    </button>
                  ))}
                </div>
                <Range
                  label="Matiz"
                  value={shift.hue}
                  min={-180}
                  max={180}
                  step={1}
                  onChange={(hue) => setShift((s) => ({ ...s, hue }))}
                  format={(v) => `${v > 0 ? "+" : ""}${v}°`}
                />
                <Range
                  label="Saturação"
                  value={shift.sat}
                  min={0}
                  max={2}
                  step={0.05}
                  onChange={(sat) => setShift((s) => ({ ...s, sat }))}
                  format={(v) => `${Math.round(v * 100)}%`}
                />
                <Range
                  label="Brilho"
                  value={shift.light}
                  min={0.5}
                  max={1.5}
                  step={0.05}
                  onChange={(light) => setShift((s) => ({ ...s, light }))}
                  format={(v) => `${Math.round(v * 100)}%`}
                />
                <div className="grid grid-cols-[1fr_90px] gap-2">
                  <label className="block">
                    <span className={LBL}>Nome</span>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Dourada"
                      maxLength={24}
                      className={INPUT}
                    />
                  </label>
                  <label className="block">
                    <span className={LBL}>Preço ✦</span>
                    <input
                      type="number"
                      min={0}
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      className={INPUT}
                    />
                  </label>
                </div>
              </div>
            </section>
          </div>

          <div className="shrink-0 border-t border-white/10 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-5">
            {err && (
              <p role="alert" className="mb-2 text-[12px] text-red-300">
                {err}
              </p>
            )}
            <button
              onClick={() => void save()}
              disabled={saving || rendering}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-glow transition active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Droplets className="h-4 w-4" />}
              Criar croma
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Range({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between">
        <span className={LBL}>{label}</span>
        <span className="font-mono text-[11px] text-foreground/60">{format(value)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 w-full accent-[hsl(var(--primary))]"
      />
    </label>
  );
}

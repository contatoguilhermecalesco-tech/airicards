// Admin — Criador de Cosmético (sem código).
// Cria um item da loja com arte enviada e parâmetros visuais salvos no banco.
// O app desenha o item pelo slot (ver lib/cosmetic-registry.ts).
import { CaseSensitive, Frame } from "lucide-react";
import { ProfileLookDemo } from "@/components/cosmetics/ProfileLookDemo";
import { NAME_EFFECTS, NAME_FONTS, NAME_PRESETS, StyledName } from "@/components/cosmetics/NameStyle";
import { DEFAULT_PROFILE_FRAME, FRAME_MODELS, FRAME_PRESETS, ProfileFrameArt, profileFrameDef } from "@/components/cosmetics/ProfileFrame";
import type { NameEffect, NameFont } from "@/lib/cosmetic-registry";
import { COSMETIC_PRICES } from "@/lib/shop-pricing";
import { useEffect, useRef, useState } from "react";
import {
  Crown,
  Flame,
  Gem,
  IdCard,
  Layers,
  Loader2,
  Radio,
  Smile,
  Sparkles,
  Stamp,
  Trash2,
  Type,
  LayoutGrid,
  Layers as LayersIcon,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import { createDynamicCosmetic, updateDynamicCosmetic, type ShopItem } from "@/lib/shop";
import {
  isAcceptedImage,
  measureHatFit,
  removeBundleSplashFile,
  uploadCosmeticArt,
} from "@/lib/shop-upload";
import {
  toDynamicCosmetic,
  upsertDynamicCosmetic,
  type DynamicCosmeticConfig,
  type DynamicSlot,
  type OverlayKind,
  type AuraSpeed,
} from "@/lib/cosmetic-registry";
import { AvatarCrown, medalFromConfig, type CrownArt, type HatFit, type HatIdle } from "@/components/profile/AvatarCrown";
import { AuraRing } from "@/components/AuraRing";
import type { AuraKind } from "@/lib/aura";
import { DynamicOverlay } from "@/components/cosmetics/DynamicOverlay";
import { EnemySealSigil } from "@/components/review/EnemySeal";
import { CosmeticTitle } from "@/components/profile/CosmeticTitle";
import {
  DEFAULT_DECK_FRAME_FIT,
  DeckFrameOverlay,
  deckFrameGlow,
  scaleDeckFrame,
  type DeckFrameDef,
} from "@/components/cosmetics/DeckFrame";
import { RARITY_META, RARITY_ORDER, type Rarity } from "@/components/shop/shop-visuals";
import { SOUND_PRESETS, type SoundPreset } from "@/lib/cosmetic-sound";
import { EmoteStage } from "@/components/duel/DuelEmotes";
import { RadioPanel } from "@/components/cosmetics/RadioDemo";
import { CharmStage, DEFAULT_CHARM, type CharmSide } from "@/components/cosmetics/CardCharm";
import { DEFAULT_PLAYER_CARD } from "@/components/cosmetics/PlayerCard";
import { PlayerCardStage } from "@/components/cosmetics/PlayerCardShowcase";

const LBL = "text-[11px] font-semibold uppercase tracking-wider text-foreground/60";
const INPUT =
  "mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm outline-none placeholder:text-foreground/40 focus:border-primary";

const SLOTS: { id: DynamicSlot; label: string; hint: string; Icon: LucideIcon }[] = [
  { id: "nameplate", label: "Avatar", hint: "Chapéu, coroa ou moldura", Icon: Crown },
  { id: "decoration", label: "Aura", hint: "Anel animado no avatar", Icon: Sparkles },
  { id: "table", label: "Mesa", hint: "Fundo da tela de estudo", Icon: Layers },
  { id: "overlay", label: "Efeito", hint: "Partículas na capa", Icon: Flame },
  { id: "enemy_seal", label: "Selo", hint: "Marca nas cartas inimigas", Icon: Stamp },
  { id: "title", label: "Título", hint: "Abaixo do nome no perfil", Icon: Type },
  { id: "deck_frame", label: "Moldura", hint: "Borda dos decks na Biblioteca", Icon: LayoutGrid },
  { id: "sound", label: "Rádio", hint: "Sons de acerto e erro na revisão", Icon: Radio },
  { id: "charm", label: "Pingente", hint: "Chaveiro pendurado na carta", Icon: Gem },
  { id: "player_card", label: "Cartão", hint: "Cartão de jogador: perfil, ranking e duelo", Icon: IdCard },
  { id: "emote", label: "Emote", hint: "Reação da Airi enviada no duelo", Icon: Smile },
  { id: "profile_frame", label: "Moldura de perfil", hint: "Topo e base do cartão do perfil", Icon: Frame },
  { id: "name_style", label: "Estilo do nome", hint: "Letra, cores e brilho do nome", Icon: CaseSensitive },
];

const AURA_KINDS: { id: AuraKind; label: string }[] = [
  { id: "spin", label: "Giratório" },
  { id: "dual", label: "Duplo" },
  { id: "crystal", label: "Cristal" },
  { id: "flicker", label: "Chamas" },
  { id: "sparkle", label: "Faíscas" },
  { id: "glitch", label: "Glitch" },
  { id: "hueshift", label: "Holograma" },
  { id: "pulseRay", label: "Raios" },
  { id: "cosmic", label: "Cósmico" },
];

/** Paletas prontas da aura: preenchem cor principal e secundária. */
const AURA_PALETTES: { label: string; ring: string; secondary: string }[] = [
  { label: "Algodão-doce", ring: "#ff8fb8", secondary: "#fff0f6" },
  { label: "Morango", ring: "#ff4d6d", secondary: "#ffd6e0" },
  { label: "Fogo", ring: "#f97316", secondary: "#fbbf24" },
  { label: "Gelo", ring: "#93c5fd", secondary: "#e0f2fe" },
  { label: "Neon", ring: "#f0abfc", secondary: "#22d3ee" },
  { label: "Dourado", ring: "#fbbf24", secondary: "#fff7d6" },
  { label: "Esmeralda", ring: "#34d399", secondary: "#a7f3d0" },
  { label: "Galáxia", ring: "#a78bfa", secondary: "#22d3ee" },
  { label: "Sangue", ring: "#e11d48", secondary: "#2a0a12" },
  { label: "Sombra", ring: "#7c3aed", secondary: "#1e1b4b" },
];

const OVERLAY_KINDS: { id: OverlayKind; label: string }[] = [
  { id: "petals", label: "Pétalas" },
  { id: "paper", label: "Papel" },
  { id: "snow", label: "Neve" },
  { id: "embers", label: "Brasas" },
  { id: "fog", label: "Névoa" },
  { id: "bounce", label: "Quicar" },
];

const SPEEDS: { id: AuraSpeed; label: string }[] = [
  { id: "slow", label: "Lenta" },
  { id: "normal", label: "Normal" },
  { id: "fast", label: "Rápida" },
];

function slugKey(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

/** #rrggbb + alfa (0–1) → #rrggbbaa */
function withAlpha(hex: string, alpha: number) {
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
}

export function CosmeticCreatorModal({
  initial,
  onClose,
  onCreated,
}: {
  /** Cosmético já criado: abre em modo edição (slot e chave travados). */
  initial?: ShopItem | null;
  onClose: () => void;
  onCreated: (item: ShopItem) => void;
}) {
  // Valores salvos do item em edição (ou vazios, para um item novo).
  const [init] = useState(() => {
    const dyn = initial ? toDynamicCosmetic(initial) : null;
    const p = (initial?.payload ?? {}) as Record<string, unknown>;
    return { dyn, c: dyn?.config ?? ({} as DynamicCosmeticConfig), rarity: p.rarity };
  });
  const editing = Boolean(init.dyn);
  const c0 = init.c;
  const hatFit0 = c0.hatFit ?? null;

  const [slot, setSlot] = useState<DynamicSlot>(init.dyn?.slot ?? "nameplate");
  const [name, setName] = useState(initial?.name ?? "");
  const [key, setKey] = useState(init.dyn?.key ?? "");
  const [keyTouched, setKeyTouched] = useState(editing);
  const [desc, setDesc] = useState(initial?.description ?? "");
  const [rarity, setRarity] = useState<Rarity>(
    RARITY_ORDER.includes(init.rarity as Rarity) ? (init.rarity as Rarity) : "epic",
  );
  const [price, setPrice] = useState(initial ? String(initial.price ?? 0) : String(COSMETIC_PRICES.epic));

  const [art, setArt] = useState<string | null>(init.dyn?.artUrl ?? null);
  const [uploads, setUploads] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const [accent, setAccent] = useState(c0.accent ?? "#a78bfa");
  const [mode, setMode] = useState<"hat" | "ring">(c0.mode ?? "hat");
  const [baseFit, setBaseFit] = useState<HatFit | null>(hatFit0);
  const [fit, setFit] = useState(hatFit0?.fit ?? 1);
  const [seat, setSeat] = useState(hatFit0?.seat ?? 0.16);
  const [offsetX, setOffsetX] = useState(hatFit0?.offsetX ?? 0);
  const [rotate, setRotate] = useState(hatFit0?.rotate ?? 0);
  const [flip, setFlip] = useState(hatFit0?.flip ?? false);
  const [idle, setIdle] = useState<HatIdle | "">(hatFit0?.idle ?? "");
  const [medalOn, setMedalOn] = useState(!c0.medal?.off);
  /** "" = acompanha a cor do adereço */
  const [medalColor, setMedalColor] = useState(c0.medal?.color ?? "");
  const [medalIntensity, setMedalIntensity] = useState(c0.medal?.intensity ?? 1);
  const [ringScale, setRingScale] = useState(c0.ringScale ?? 1.78);

  const [auraSecondary, setAuraSecondary] = useState(c0.aura?.secondary ?? "#f0abfc");
  const [auraKind, setAuraKind] = useState<AuraKind>(c0.aura?.kind ?? "crystal");
  const [auraSpeed, setAuraSpeed] = useState<AuraSpeed>(c0.aura?.speed ?? "normal");
  const [auraWidth, setAuraWidth] = useState(c0.aura?.width ?? 1);
  const [auraGlow, setAuraGlow] = useState(c0.aura?.glow ?? 1);
  const [auraArtMode, setAuraArtMode] = useState<"orbit" | "halo">(c0.aura?.artMode ?? "orbit");
  const [auraArtCount, setAuraArtCount] = useState(c0.aura?.artCount ?? 4);
  const [auraArtSize, setAuraArtSize] = useState(c0.aura?.artSize ?? 1);

  const [hit, setHit] = useState(c0.table?.hitAccent ?? "#34d399");
  const [miss, setMiss] = useState(c0.table?.missAccent ?? "#f43f5e");

  const [overlayRenderer, setOverlayRenderer] = useState<"css" | "3d">(
    // Itens novos começam no motor das Rosas; os salvos mantêm o que tinham.
    c0.overlay ? (c0.overlay.renderer ?? "css") : "css",
  );
  const [overlayGlow, setOverlayGlow] = useState(c0.overlay?.color2 ?? "#fde68a");
  const [overlaySpeed, setOverlaySpeed] = useState(c0.overlay?.speed ?? 1);
  const [overlayDensity, setOverlayDensity] = useState(c0.overlay?.density ?? 26);
  const [overlaySize, setOverlaySize] = useState(c0.overlay?.size ?? 1);
  const [overlayKind, setOverlayKind] = useState<OverlayKind>(c0.overlay?.kind ?? "petals");

  const [hitLabel, setHitLabel] = useState(c0.seal?.hitLabel ?? "DERROTADO");
  const [missLabel, setMissLabel] = useState(c0.seal?.missLabel ?? "MARCADO");

  const [titleText, setTitleText] = useState(c0.title?.text ?? "");
  const [titleTo, setTitleTo] = useState(c0.title?.to ?? "#fde68a");

  const [soundPreset, setSoundPreset] = useState<SoundPreset>(c0.sound?.preset ?? "synthwave");
  const [soundVolume, setSoundVolume] = useState(c0.sound?.volume ?? 0.7);
  const [soundPitch, setSoundPitch] = useState(c0.sound?.pitch ?? 0);

  const [charmSize, setCharmSize] = useState(c0.charm?.size ?? DEFAULT_CHARM.size);
  const [charmCord, setCharmCord] = useState(c0.charm?.cord ?? DEFAULT_CHARM.cord);
  const [charmSide, setCharmSide] = useState<CharmSide>(c0.charm?.side ?? DEFAULT_CHARM.side);
  const [charmBounce, setCharmBounce] = useState(c0.charm?.bounce ?? DEFAULT_CHARM.bounce);
  const [cardFocusY, setCardFocusY] = useState(c0.playerCard?.focusY ?? DEFAULT_PLAYER_CARD.focusY);
  const [cardTallY, setCardTallY] = useState(c0.playerCard?.tallY ?? DEFAULT_PLAYER_CARD.tallY);
  const [cardFocusX, setCardFocusX] = useState(c0.playerCard?.focusX ?? DEFAULT_PLAYER_CARD.focusX);
  const [cardTallX, setCardTallX] = useState(c0.playerCard?.tallX ?? DEFAULT_PLAYER_CARD.tallX);

  const [frameSlice, setFrameSlice] = useState(c0.deckFrame?.slice ?? DEFAULT_DECK_FRAME_FIT.slice);
  const [frameWidth, setFrameWidth] = useState(c0.deckFrame?.width ?? DEFAULT_DECK_FRAME_FIT.width);
  const [frameOutset, setFrameOutset] = useState(
    c0.deckFrame?.outset ?? DEFAULT_DECK_FRAME_FIT.outset,
  );

  const [pfScale, setPfScale] = useState(c0.profileFrame?.scale ?? DEFAULT_PROFILE_FRAME.scale);
  const [pfLift, setPfLift] = useState(c0.profileFrame?.lift ?? DEFAULT_PROFILE_FRAME.lift);
  const [pfBase, setPfBase] = useState(c0.profileFrame?.base ?? "");
  const [pfModel, setPfModel] = useState(c0.profileFrame?.model ?? DEFAULT_PROFILE_FRAME.model);
  const [pfVine, setPfVine] = useState(c0.profileFrame?.vine ?? DEFAULT_PROFILE_FRAME.vine);
  const [pfGlow, setPfGlow] = useState(c0.profileFrame?.glow ?? DEFAULT_PROFILE_FRAME.glow);
  const [pfPulse, setPfPulse] = useState(c0.profileFrame?.pulse ?? DEFAULT_PROFILE_FRAME.pulse);
  const [pfSparkles, setPfSparkles] = useState(c0.profileFrame?.sparkles ?? DEFAULT_PROFILE_FRAME.sparkles);
  const [nameFont, setNameFont] = useState<NameFont>(c0.nameStyle?.font ?? "gotica");
  const [nameEffect, setNameEffect] = useState<NameEffect>(c0.nameStyle?.effect ?? "neon");
  const [nameTo, setNameTo] = useState(c0.nameStyle?.to ?? "#ffffff");
  const [nameGlow, setNameGlow] = useState(c0.nameStyle?.glow ?? (c0.nameStyle ? 0 : 1));
  const [nameMotion, setNameMotion] = useState(c0.nameStyle?.motion ?? false);
  /** Só para a prévia: testar nomes curtos e longos. */
  const [sampleName, setSampleName] = useState("");
  const nameFx = NAME_EFFECTS.find((e) => e.id === nameEffect) ?? NAME_EFFECTS[0];
  function applyNamePreset(p: (typeof NAME_PRESETS)[number]) {
    setNameFont(p.style.font);
    setNameEffect(p.style.effect);
    setAccent(p.style.from);
    setNameTo(p.style.to);
    setNameGlow(p.style.glow ?? 0);
    setNameMotion(p.style.motion ?? false);
    suggestName(p.label);
  }
  function applyFramePreset(p: (typeof FRAME_PRESETS)[number]) {
    setAccent(p.accent);
    setPfModel(p.style.model);
    setPfVine(p.style.vine);
    setPfGlow(p.style.glow);
    setPfPulse(p.style.pulse);
    setPfSparkles(p.style.sparkles);
    suggestName(p.label);
  }
  /** Aproveita o nome do estilo pronto se você ainda não escreveu um. */
  function suggestName(label: string) {
    const isPreset = [...NAME_PRESETS, ...FRAME_PRESETS].some((x) => x.label === name);
    if (!editing && (!name.trim() || isPreset)) setName(label);
  }

  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!keyTouched) setKey(slugKey(name));
  }, [name, keyTouched]);

  // Trocar de slot descarta a arte (cada slot pede um tipo de imagem).
  function pickSlot(next: DynamicSlot) {
    if (next === slot || editing) return;
    setSlot(next);
    setArt(null);
    setPfBase("");
    setBaseFit(null);
    setErr(null);
  }

  function close() {
    void Promise.all(uploads.map((u) => removeBundleSplashFile(u)));
    onClose();
  }

  const needsArt =
    slot === "nameplate" || slot === "table" || slot === "charm" || slot === "player_card" || slot === "emote";
  const takesArt =
    needsArt || slot === "overlay" || slot === "enemy_seal" || slot === "deck_frame" || slot === "decoration" || slot === "profile_frame";
  const artKind = slot === "table" || slot === "player_card" ? "wallpaper" : "transparent";

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setErr(null);
    if (!isAcceptedImage(file)) {
      setErr("Use uma imagem JPG, PNG ou WebP.");
      return;
    }
    if (artKind === "transparent" && file.type === "image/jpeg") {
      setErr("Para este slot use PNG ou WebP com fundo transparente.");
      return;
    }
    setUploading(true);
    try {
      if (slot === "nameplate") {
        // Mede o encaixe a partir do arquivo local (sem depender do storage).
        const local = URL.createObjectURL(file);
        try {
          setBaseFit(await measureHatFit(local));
        } finally {
          URL.revokeObjectURL(local);
        }
        setFit(1);
        setSeat(0.16);
        setOffsetX(0);
        setRotate(0);
        setFlip(false);
      }
      const url = await uploadCosmeticArt(key || "rascunho", file, artKind);
      setUploads((u) => [...u, url]);
      setArt(url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Falha no envio da imagem.");
    } finally {
      setUploading(false);
    }
  }

  async function handleFrameBase(file: File | undefined) {
    if (!file) return;
    setErr(null);
    setUploading(true);
    try {
      const url = await uploadCosmeticArt(key || "rascunho", file, "transparent");
      setUploads((u) => [...u, url]);
      setPfBase(url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Falha no envio da imagem.");
    } finally {
      setUploading(false);
    }
  }

  const hatFit: HatFit | null = baseFit
    ? {
        ...baseFit,
        fit,
        seat,
        // Só grava os ajustes livres quando usados (encaixes antigos ficam iguais).
        ...(Math.abs(offsetX) > 0.0001 ? { offsetX: round3(offsetX) } : { offsetX: undefined }),
        ...(Math.abs(rotate) > 0.01 ? { rotate: Math.round(rotate * 10) / 10 } : { rotate: undefined }),
        ...(flip ? { flip: true } : { flip: undefined }),
        ...(idle ? { idle } : { idle: undefined }),
      }
    : null;

  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  function nudgeHat(dx: number, dy: number) {
    if (dx) setOffsetX((v) => clamp(v + dx, -0.6, 0.6));
    if (dy) setSeat((v) => clamp(v + dy, -0.5, 0.9));
  }
  function resetHat() {
    setFit(1);
    setSeat(0.16);
    setOffsetX(0);
    setRotate(0);
    setFlip(false);
  }

  const config: DynamicCosmeticConfig = (() => {
    const base: DynamicCosmeticConfig = { accent, glow: withAlpha(accent, 0.3) };
    switch (slot) {
      case "nameplate":
        return mode === "ring"
          ? { ...base, mode, ringScale }
          : {
              ...base,
              mode,
              hatFit: hatFit ?? undefined,
              medal: medalOn
                ? { color: medalColor || undefined, intensity: Math.round(medalIntensity * 100) / 100 }
                : { off: true },
            };
      case "decoration":
        return {
          ...base,
          aura: {
            ring: accent,
            secondary: auraSecondary,
            kind: auraKind,
            speed: auraSpeed,
            width: auraWidth,
            glow: auraGlow,
            artMode: auraArtMode,
            artCount: auraArtCount,
            artSize: auraArtSize,
          },
        };
      case "table":
        return { ...base, table: { hitAccent: hit, missAccent: miss } };
      case "overlay":
        return { ...base, overlay: { kind: overlayKind, color: accent, color2: overlayGlow, renderer: overlayRenderer, speed: overlaySpeed, density: overlayDensity, size: overlaySize } };
      case "enemy_seal":
        return { ...base, seal: { color: accent, hitLabel, missLabel } };
      case "title":
        return { ...base, title: { text: titleText.trim(), from: accent, to: titleTo } };
      case "deck_frame":
        return {
          ...base,
          deckFrame: { slice: frameSlice, width: frameWidth, outset: frameOutset },
        };
      case "profile_frame":
        return {
          ...base,
          profileFrame: {
            scale: pfScale,
            lift: pfLift,
            base: pfBase,
            model: pfModel,
            vine: pfVine,
            glow: pfGlow,
            pulse: pfPulse,
            sparkles: pfSparkles,
          },
        };
      case "name_style":
        return { ...base, nameStyle: {
            font: nameFont,
            effect: nameEffect,
            from: accent,
            to: nameTo,
            glow: nameFx.glow ? nameGlow : 0,
            motion: nameFx.motion ? nameMotion : false,
          },
        };
      case "sound":
        return { ...base, sound: { preset: soundPreset, volume: soundVolume, pitch: soundPitch } };
      case "charm":
        return {
          ...base,
          charm: { size: charmSize, cord: charmCord, side: charmSide, bounce: charmBounce },
        };
      case "player_card":
        return { ...base, playerCard: { focusX: cardFocusX, focusY: cardFocusY, tallX: cardTallX, tallY: cardTallY },
        };
    }
    return base;
  })();

  async function create() {
    setErr(null);
    if (!name.trim()) return setErr("Dê um nome ao cosmético.");
    if (!/^[a-z0-9_]{2,40}$/.test(key))
      return setErr("Chave: use 2 a 40 letras minúsculas, números ou _.");
    if (needsArt && !art) return setErr("Envie a arte antes de criar.");
    if (slot === "title" && !titleText.trim()) return setErr("Escreva o texto do título.");
    const finalBase = slot === "profile_frame" ? pfBase : "";
    setSaving(true);
    try {
      if (editing && initial) {
        const before = init.dyn?.artUrl ?? null;
        const finalArt = takesArt ? art : null;
        const beforeBase = c0.profileFrame?.base;
        const item = await updateDynamicCosmetic(initial, {
          name: name.trim(),
          description: desc.trim(),
          price: Number(price) || 0,
          rarity,
          artUrl: finalArt,
          config: config as Record<string, unknown>,
        });
        const dyn = toDynamicCosmetic(item);
        if (dyn) upsertDynamicCosmetic(dyn);
        // Descarta envios não usados e a arte antiga, se foi trocada.
        const stale = uploads.filter((u) => u !== finalArt && u !== finalBase);
        if (before && before !== finalArt) stale.push(before);
        if (beforeBase && beforeBase !== finalBase) stale.push(beforeBase);
        void Promise.all(stale.map((u) => removeBundleSplashFile(u)));
        onCreated(item);
        return;
      }
      const item = await createDynamicCosmetic({
        slot,
        key,
        name: name.trim(),
        description: desc.trim(),
        price: Number(price) || 0,
        rarity,
        artUrl: takesArt ? art : null,
        config: config as Record<string, unknown>,
        icon: SLOT_ICON[slot],
      });
      const dyn = toDynamicCosmetic(item);
      if (dyn) upsertDynamicCosmetic(dyn);
      // As imagens usadas ficam; descarta só as que foram trocadas.
      void Promise.all(uploads.filter((u) => u !== art && u !== finalBase).map((u) => removeBundleSplashFile(u)));
      onCreated(item);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não foi possível criar o cosmético.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        // Não deixa o clique fechar também o editor de bundle por baixo.
        e.stopPropagation();
        close();
      }}
    >
      <div className="flex h-full w-full items-stretch justify-center sm:items-center sm:p-6">
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex h-full w-full flex-col overflow-hidden border-white/10 bg-[oklch(0.14_0.02_285)] shadow-2xl sm:h-auto sm:max-h-[90vh] sm:max-w-3xl sm:rounded-3xl sm:border"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-5 sm:pt-4">
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold">
                {editing ? "Editar cosmético" : "Novo cosmético"}
              </h3>
              <p className="text-[11px] text-foreground/50">
                Arte + ajustes → aparece no app sem código
              </p>
            </div>
            <button
              onClick={close}
              aria-label="Fechar"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-foreground/70 transition hover:bg-white/[0.1]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5">
            {/* Passo 1 — Slot */}
            <section>
              <p className={LBL}>1 · Tipo</p>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {SLOTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => pickSlot(s.id)}
                    aria-pressed={slot === s.id}
                    disabled={editing && slot !== s.id}
                    className={`flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-center transition ${
                      slot === s.id
                        ? "border-primary/60 bg-primary/15 text-foreground"
                        : "border-white/10 bg-white/[0.03] text-foreground/70 hover:bg-white/[0.06]"
                    } disabled:cursor-not-allowed disabled:opacity-35`}
                  >
                    <s.Icon className="h-5 w-5" />
                    <span className="text-[12px] font-semibold">{s.label}</span>
                    <span className="text-[9.5px] leading-tight text-foreground/50">{s.hint}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Passo 2 — Identificação */}
            <section className="grid gap-3 sm:grid-cols-2">
              <p className={`${LBL} sm:col-span-2`}>2 · Identificação</p>
              <label className="block">
                <span className={LBL}>Nome</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Toquinha de Ano Novo"
                  className={INPUT}
                />
              </label>
              <label className="block">
                <span className={LBL}>Chave</span>
                <input
                  value={key}
                  readOnly={editing}
                  title={editing ? "A chave não muda depois de criado (as carteiras usam ela)." : undefined}
                  onChange={(e) => {
                    if (editing) return;
                    setKeyTouched(true);
                    setKey(slugKey(e.target.value));
                  }}
                  placeholder="toquinha_ano_novo"
                  className={`${INPUT} font-mono`}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className={LBL}>Descrição</span>
                <textarea
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  rows={2}
                  className={INPUT}
                />
              </label>
              <label className="block">
                <span className={LBL}>Raridade</span>
                <select
                  value={rarity}
                  onChange={(e) => {
                    const r = e.target.value as Rarity;
                    setRarity(r);
                    // Item novo: o preço acompanha a tabela padrão da raridade.
                    if (!initial) setPrice(String(COSMETIC_PRICES[r]));
                  }}
                  className={INPUT}
                >
                  {RARITY_ORDER.map((r) => (
                    <option key={r} value={r}>
                      {RARITY_META[r].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className={LBL}>Preço avulso (✦)</span>
                <input
                  type="number"
                  min={0}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className={INPUT}
                />
                {Number(price) !== COSMETIC_PRICES[rarity] && (
                  <button
                    type="button"
                    onClick={() => setPrice(String(COSMETIC_PRICES[rarity]))}
                    className="mt-1 text-[11px] text-primary underline-offset-2 hover:underline"
                  >
                    Usar preço padrão ({COSMETIC_PRICES[rarity]} ✦)
                  </button>
                )}
              </label>
            </section>

            {/* Passo 3 — Arte & calibração */}
            <section className="space-y-3">
              <p className={LBL}>{slot === "name_style" ? "3 · Estilo" : "3 · Arte e ajustes"}</p>
              {slot === "name_style" && (
                <div>
                  <p className="text-[12px] text-foreground/60">Comece por um estilo pronto e mude o que quiser.</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {NAME_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => applyNamePreset(p)}
                        className="grid min-h-[52px] place-items-center rounded-xl border border-white/10 bg-[#17161b] px-2 text-center text-[17px] font-bold leading-tight text-white transition hover:border-white/30"
                      >
                        <span>
                          <StyledName name={p.label} look={p.style} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {slot === "profile_frame" && !art && (
                <div>
                  <p className="text-[12px] text-foreground/60">
                    Comece por um modelo pronto e mude o que quiser, ou envie a sua arte em PNG.
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {FRAME_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => applyFramePreset(p)}
                        className="flex flex-col items-center rounded-xl border border-white/10 bg-[#17161b] px-3 pb-2 pt-4 transition hover:border-white/30"
                      >
                        <span className="relative block h-[58px] w-[82%] rounded-md bg-white/[0.06]">
                          <ProfileFrameArt frame={profileFrameDef(null, { accent: p.accent, profileFrame: p.style })} still />
                        </span>
                        <span className="mt-2 text-[12px] font-semibold text-white/85">{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-[1fr_1fr]">
                <Preview
                  slot={slot}
                  art={art}
                  config={config}
                  name={name || "Cosmético"}
                  mode={mode}
                  sampleName={sampleName}
                  hatEdit={
                    slot === "nameplate" && mode === "hat" && baseFit
                      ? {
                          onDrag: nudgeHat,
                          onSize: (d) => setFit((v) => clamp(v + d, 0.4, 2.4)),
                          onRotate: (d) => setRotate((v) => clamp(v + d, -45, 45)),
                        }
                      : undefined
                  }
                />
                <div className="space-y-3">
                  {takesArt && (
                    <ArtDrop
                      art={art}
                      name={slot === "profile_frame" ? "topo" : undefined}
                      uploading={uploading}
                      hint={
                        slot === "table"
                          ? "Wallpaper 16:9 (ex.: 2400×1200), JPG ou PNG"
                          : slot === "overlay"
                            ? "Opcional: uma partícula em PNG transparente"
                          : slot === "enemy_seal"
                            ? "Opcional: brasão em PNG transparente"
                          : slot === "profile_frame"
                            ? "Topo: PNG transparente deitado (ex.: 1600×640), centro vazio (sem arte = o modelo escolhido)"
                          : slot === "decoration"
                            ? "Opcional: PNG transparente (ex.: coraçãozinho) que gira junto com a aura"
                            : slot === "deck_frame"
                              ? "Opcional: moldura quadrada em PNG, enfeites nos cantos (sem arte = borda na cor)"
                            : slot === "charm"
                              ? "PNG transparente do chaveiro (ex.: 512×512), argola no topo"
                            : slot === "player_card"
                              ? "Arte vertical 2:5 (ex.: 536×1340), JPG ou PNG, personagem no terço de cima"
                            : slot === "emote"
                              ? "Emote em PNG transparente, quadrado (ex.: 1024×1024)"
                            : "PNG transparente só com o adereço"
                      }
                      onFile={handleFile}
                      onClear={() => {
                        setArt(null);
                        setBaseFit(null);
                      }}
                    />
                  )}

                  {slot === "profile_frame" && (
                    <ArtDrop
                      art={pfBase || null}
                      name="base"
                      uploading={uploading}
                      hint="Opcional: base em PNG transparente (ex.: 1600×480), fecha o pé do cartão"
                      onFile={handleFrameBase}
                      onClear={() => setPfBase("")}
                    />
                  )}

                  <ColorField
                    label={slot === "decoration" ? "Cor principal" : slot === "name_style" ? nameFx.labels[0] : "Cor"}
                    value={accent}
                    onChange={setAccent}
                  />

                  {slot === "nameplate" && (
                    <>
                      <Segmented
                        label="Encaixe"
                        value={mode}
                        options={[
                          { id: "hat", label: "Chapéu (topo)" },
                          { id: "ring", label: "Moldura (anel)" },
                        ]}
                        onChange={(v) => setMode(v as "hat" | "ring")}
                      />
                      {mode === "hat" ? (
                        <HatControls
                          fit={fit}
                          seat={seat}
                          offsetX={offsetX}
                          rotate={rotate}
                          flip={flip}
                          disabled={!baseFit}
                          onFit={(v) => setFit(clamp(v, 0.4, 2.4))}
                          onSeat={(v) => setSeat(clamp(v, -0.5, 0.9))}
                          onOffsetX={(v) => setOffsetX(clamp(v, -0.6, 0.6))}
                          onRotate={(v) => setRotate(clamp(v, -45, 45))}
                          onFlip={() => setFlip((v) => !v)}
                          onNudge={nudgeHat}
                          onReset={resetHat}
                        />
                      ) : null}
                      {mode === "hat" ? <IdleControls value={idle} onChange={setIdle} /> : null}
                      {mode === "hat" ? (
                        <MedalControls
                          on={medalOn}
                          color={medalColor || accent}
                          followsAccent={!medalColor}
                          intensity={medalIntensity}
                          onToggle={() => setMedalOn((v) => !v)}
                          onColor={setMedalColor}
                          onFollowAccent={() => setMedalColor("")}
                          onIntensity={setMedalIntensity}
                        />
                      ) : (
                        <Slider
                          label="Tamanho do anel"
                          value={ringScale}
                          min={1.2}
                          max={2.2}
                          step={0.02}
                          onChange={setRingScale}
                          format={(v) => `${v.toFixed(2)}×`}
                        />
                      )}
                    </>
                  )}

                  {slot === "decoration" && (
                    <>
                      <ColorField
                        label="Cor secundária"
                        value={auraSecondary}
                        onChange={setAuraSecondary}
                      />
                      <div>
                        <span className={LBL}>Paletas prontas</span>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {AURA_PALETTES.map((p) => {
                            const on = accent === p.ring && auraSecondary === p.secondary;
                            return (
                              <button
                                key={p.label}
                                type="button"
                                title={p.label}
                                aria-pressed={on}
                                onClick={() => {
                                  setAccent(p.ring);
                                  setAuraSecondary(p.secondary);
                                }}
                                className={`flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 text-[11px] transition ${
                                  on
                                    ? "border-primary/60 bg-primary/15 text-foreground"
                                    : "border-white/10 bg-black/30 text-foreground/70 hover:text-foreground"
                                }`}
                              >
                                <span
                                  className="h-4 w-4 rounded-full"
                                  style={{ background: `linear-gradient(135deg, ${p.ring} 50%, ${p.secondary} 50%)` }}
                                />
                                {p.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div>
                        <span className={LBL}>Movimento</span>
                        <div className="mt-1 grid grid-cols-3 gap-1.5">
                          {AURA_KINDS.map((k) => (
                            <button
                              key={k.id}
                              type="button"
                              aria-pressed={auraKind === k.id}
                              onClick={() => setAuraKind(k.id)}
                              className={`flex flex-col items-center gap-1.5 rounded-2xl border px-1 pb-1.5 pt-2.5 text-[11px] transition ${
                                auraKind === k.id
                                  ? "border-primary/60 bg-primary/15 text-foreground"
                                  : "border-white/10 bg-black/30 text-foreground/60 hover:text-foreground"
                              }`}
                            >
                              <AuraRing
                                size={40}
                                profile={{ ring: accent, secondary: auraSecondary, kind: k.id, speed: auraSpeed }}
                              >
                                <span className="relative block h-[34px] w-[34px] rounded-full bg-gradient-to-br from-[#6d5bd0] to-[#2a2350]" />
                              </AuraRing>
                              {k.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <Segmented
                        label="Velocidade"
                        value={auraSpeed}
                        options={SPEEDS}
                        onChange={(v) => setAuraSpeed(v as AuraSpeed)}
                      />
                      <Slider
                        label="Espessura do anel"
                        value={auraWidth}
                        min={0.5}
                        max={3}
                        step={0.1}
                        onChange={setAuraWidth}
                        format={(v) => (v === 1 ? "padrão" : `${v.toFixed(1)}×`)}
                      />
                      <Slider
                        label="Brilho"
                        value={auraGlow}
                        min={0}
                        max={2}
                        step={0.1}
                        onChange={setAuraGlow}
                        format={(v) => (v === 0 ? "apagado" : v === 1 ? "padrão" : `${v.toFixed(1)}×`)}
                      />
                      {art && (
                        <>
                          <Segmented
                            label="Arte da aura"
                            value={auraArtMode}
                            options={[
                              { id: "orbit", label: "Orbitando o anel" },
                              { id: "halo", label: "Girando atrás" },
                            ]}
                            onChange={(v) => setAuraArtMode(v as "orbit" | "halo")}
                          />
                          {auraArtMode === "orbit" && (
                            <Slider
                              label="Quantidade"
                              value={auraArtCount}
                              min={1}
                              max={8}
                              step={1}
                              onChange={setAuraArtCount}
                              format={(v) => String(v)}
                            />
                          )}
                          <Slider
                            label="Tamanho da arte"
                            value={auraArtSize}
                            min={0.4}
                            max={2.5}
                            step={0.1}
                            onChange={setAuraArtSize}
                            format={(v) => `${v.toFixed(1)}×`}
                          />
                        </>
                      )}
                    </>
                  )}

                  {slot === "table" && (
                    <>
                      <ColorField label="Brilho de acerto" value={hit} onChange={setHit} />
                      <ColorField label="Tremor de erro" value={miss} onChange={setMiss} />
                    </>
                  )}

                  {slot === "overlay" && (
                    <>
                    <Segmented label="Animação" value={overlayRenderer} options={[{ id: "css", label: "Clássica (Rosas)" }, { id: "3d", label: "Profundidade 3D" }]} onChange={(v) => setOverlayRenderer(v as "css" | "3d")} />
                    <ColorField label="Brilho" value={overlayGlow} onChange={setOverlayGlow} />
                    <Segmented
                      label="Partículas"
                      value={overlayKind}
                      options={OVERLAY_KINDS}
                      onChange={(v) => setOverlayKind(v as OverlayKind)}
                    />
                    <Slider label="Velocidade" value={overlaySpeed} min={0.25} max={3} step={0.05} onChange={setOverlaySpeed} format={(v) => `${v.toFixed(2)}×`} />
                    <Slider label="Quantidade" value={overlayDensity} min={6} max={60} step={1} onChange={setOverlayDensity} format={(v) => String(v)} />
                    <Slider label="Tamanho das partículas" value={overlaySize} min={0.4} max={3} step={0.1} onChange={setOverlaySize} format={(v) => `${v.toFixed(1)}×`} />
                    </>
                  )}

                  {slot === "player_card" && (
                    <>
                      <p className={LBL}>Cartão (ao lado do perfil e em tela cheia)</p>
                      <Slider
                        label="Horizontal"
                        value={cardTallX}
                        min={0}
                        max={100}
                        step={1}
                        onChange={setCardTallX}
                        format={(v) => (v < 20 ? "esquerda" : v > 80 ? "direita" : v === 50 ? "centro" : `${v}%`)}
                      />
                      <Slider
                        label="Vertical"
                        value={cardTallY}
                        min={0}
                        max={100}
                        step={1}
                        onChange={setCardTallY}
                        format={(v) => (v < 20 ? "topo" : v > 80 ? "base" : `${v}%`)}
                      />
                      <p className={`${LBL} pt-1`}>Capa do perfil, ranking e duelo</p>
                      <Slider
                        label="Horizontal"
                        value={cardFocusX}
                        min={0}
                        max={100}
                        step={1}
                        onChange={setCardFocusX}
                        format={(v) => (v < 20 ? "esquerda" : v > 80 ? "direita" : v === 50 ? "centro" : `${v}%`)}
                      />
                      <Slider
                        label="Vertical"
                        value={cardFocusY}
                        min={0}
                        max={100}
                        step={1}
                        onChange={setCardFocusY}
                        format={(v) => (v < 20 ? "topo" : v > 80 ? "base" : `${v}%`)}
                      />
                    </>
                  )}

                  {slot === "charm" && (
                    <>
                      <Slider
                        label="Tamanho"
                        value={charmSize}
                        min={36}
                        max={96}
                        step={1}
                        onChange={setCharmSize}
                        format={(v) => `${v}px`}
                      />
                      <Slider
                        label="Cordão"
                        value={charmCord}
                        min={10}
                        max={70}
                        step={1}
                        onChange={setCharmCord}
                        format={(v) => `${v}px`}
                      />
                      <Slider
                        label="Balanço"
                        value={charmBounce}
                        min={0.5}
                        max={2}
                        step={0.05}
                        onChange={setCharmBounce}
                        format={(v) => (v < 0.85 ? "firme" : v > 1.3 ? "solto" : "normal")}
                      />
                      <Segmented
                        label="Lado da carta"
                        value={charmSide}
                        options={[
                          { id: "right", label: "Direita" },
                          { id: "left", label: "Esquerda" },
                        ]}
                        onChange={(v) => setCharmSide(v as CharmSide)}
                      />
                    </>
                  )}

                  {slot === "sound" && (
                    <>
                      <label className="block">
                        <span className={LBL}>Estação</span>
                        <select
                          value={soundPreset}
                          onChange={(e) => setSoundPreset(e.target.value as SoundPreset)}
                          className={INPUT}
                        >
                          {SOUND_PRESETS.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label} — {p.hint}
                            </option>
                          ))}
                        </select>
                      </label>
                      <Slider
                        label="Volume"
                        value={soundVolume}
                        min={0.1}
                        max={1}
                        step={0.05}
                        onChange={setSoundVolume}
                        format={(v) => `${Math.round(v * 100)}%`}
                      />
                      <Slider
                        label="Tom"
                        value={soundPitch}
                        min={-12}
                        max={12}
                        step={1}
                        onChange={setSoundPitch}
                        format={(v) => (v > 0 ? `+${v}` : String(v))}
                      />
                      <p className="text-[11px] leading-snug text-foreground/45">
                        Os sons são criados pelo app (sem arquivo de áudio) e tocam na revisão:
                        acerto, erro, sequência de acertos, inimigo derrotado e fim da sessão.
                      </p>
                    </>
                  )}

                  {slot === "enemy_seal" && (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className={LBL}>Ao acertar</span>
                        <input
                          value={hitLabel}
                          maxLength={18}
                          onChange={(e) => setHitLabel(e.target.value.toUpperCase())}
                          className={INPUT}
                        />
                      </label>
                      <label className="block">
                        <span className={LBL}>Ao errar</span>
                        <input
                          value={missLabel}
                          maxLength={18}
                          onChange={(e) => setMissLabel(e.target.value.toUpperCase())}
                          className={INPUT}
                        />
                      </label>
                    </div>
                  )}

                  {slot === "deck_frame" && art && (
                    <>
                      <Slider
                        label="Tamanho dos cantos"
                        value={frameSlice}
                        min={10}
                        max={45}
                        step={1}
                        onChange={setFrameSlice}
                        format={(v) => `${v}%`}
                      />
                      <Slider
                        label="Espessura da borda"
                        value={frameWidth}
                        min={8}
                        max={44}
                        step={1}
                        onChange={setFrameWidth}
                        format={(v) => `${v}px`}
                      />
                      <Slider
                        label="Quanto sai para fora do card"
                        value={frameOutset}
                        min={0}
                        max={18}
                        step={1}
                        onChange={setFrameOutset}
                        format={(v) => `${v}px`}
                      />
                    </>
                  )}

                  {slot === "profile_frame" && (
                    <>
                      {!art && (
                        <>
                          <ColorField label="Cor dos ramos" value={pfVine} onChange={setPfVine} />
                          <div>
                            <span className={LBL}>Modelo</span>
                            <ChipRow options={FRAME_MODELS} value={pfModel} onChange={setPfModel} />
                          </div>
                        </>
                      )}
                      <Slider label="Brilho" value={pfGlow} min={0} max={2} step={0.1} onChange={setPfGlow} format={(v) => (v === 0 ? "sem" : `${Math.round(v * 100)}%`)} />
                      <Toggle label="Brilho pulsando" checked={pfPulse && pfGlow > 0} disabled={pfGlow === 0} onChange={setPfPulse} />
                      <Toggle label="Estrelinhas" checked={pfSparkles} onChange={setPfSparkles} />
                      <Slider label="Largura" value={pfScale} min={0.9} max={1.25} step={0.01} onChange={setPfScale} format={(v) => `${Math.round(v * 100)}%`} />
                      <Slider label="Altura fora do cartão" value={pfLift} min={0} max={20} step={0.5} onChange={setPfLift} format={(v) => `${v}%`} />
                    </>
                  )}

                  {slot === "name_style" && (
                    <>
                      {nameFx.labels[1] && <ColorField label={nameFx.labels[1]} value={nameTo} onChange={setNameTo} />}
                      <div>
                        <span className={LBL}>Efeito</span>
                        <ChipRow options={NAME_EFFECTS} value={nameEffect} onChange={setNameEffect} />
                      </div>
                      <div>
                        <span className={LBL}>Letra</span>
                        <ChipRow
                          options={NAME_FONTS}
                          value={nameFont}
                          onChange={setNameFont}
                          render={(f) => <StyledName name={f.label} look={{ font: f.id, effect: "solid", from: "currentColor", to: "currentColor" }} />}
                        />
                      </div>
                      {nameFx.glow && (
                        <Slider label="Brilho" value={nameGlow} min={0} max={2} step={0.1} onChange={setNameGlow} format={(v) => (v === 0 ? "sem" : `${Math.round(v * 100)}%`)} />
                      )}
                      {nameFx.motion && (
                        <Toggle label="Animado" checked={nameMotion} onChange={setNameMotion} />
                      )}
                      <label className="block">
                        <span className={LBL}>Testar com outro nome</span>
                        <input value={sampleName} maxLength={24} onChange={(e) => setSampleName(e.target.value)} placeholder="Só muda a prévia" className={INPUT} />
                      </label>
                    </>
                  )}

                  {slot === "title" && (
                    <>
                      <label className="block">
                        <span className={LBL}>Texto</span>
                        <input
                          value={titleText}
                          maxLength={32}
                          onChange={(e) => setTitleText(e.target.value)}
                          placeholder="Guardião da Vigília"
                          className={INPUT}
                        />
                      </label>
                      <ColorField
                        label="Cor final do brilho"
                        value={titleTo}
                        onChange={setTitleTo}
                      />
                    </>
                  )}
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
              onClick={() => void create()}
              disabled={saving || uploading}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-glow transition active:scale-[0.98] disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? "Salvar alterações" : "Criar e adicionar ao bundle"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Toggle({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`flex min-h-10 items-center justify-between gap-3 ${disabled ? "opacity-40" : "cursor-pointer"}`}>
      <span className={LBL}>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 accent-[var(--primary)]"
      />
    </label>
  );
}

function ChipRow<T extends string>({
  options,
  value,
  onChange,
  render,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  render?: (o: { id: T; label: string }) => React.ReactNode;
}) {
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-full border px-3 py-1.5 text-[12px] transition ${
            value === o.id ? "border-primary/60 bg-primary/15 text-foreground" : "border-white/10 bg-black/30 text-foreground/70 hover:text-foreground"
          }`}
        >
          {render ? render(o) : o.label}
        </button>
      ))}
    </div>
  );
}

const SLOT_ICON: Record<DynamicSlot, string> = {
  nameplate: "crown",
  decoration: "sparkles",
  table: "shield",
  overlay: "star",
  enemy_seal: "swords",
  title: "trophy",
  deck_frame: "shield",
  sound: "sparkles",
  charm: "gift",
  player_card: "star",
  emote: "sparkles",
  profile_frame: "crown",
  name_style: "star",
};

/* ------------------------------ Prévia ao vivo ------------------------------ */

/** No perfil o adereço é desenhado em 112px sobre uma foto de 88px. */
const PROFILE_CROWN_RATIO = 112 / 88;

function PreviewAvatar({ size, crown, crownSize = size }: { size: number; crown: CrownArt | null; crownSize?: number }) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div
        className="grid h-full w-full place-items-center rounded-full text-white/80 ring-1 ring-white/15"
        style={{
          background: "linear-gradient(135deg, #6d5bd0, #2a2350)",
          fontSize: size * 0.4,
          fontWeight: 700,
        }}
      >
        A
      </div>
      {crown && <AvatarCrown crown={crown} size={crownSize} />}
    </div>
  );
}

export function Preview({
  slot,
  art,
  config,
  name,
  mode,
  hatEdit,
  sampleName,
}: {
  /** Estilo do nome: nome de teste da prévia. */
  sampleName?: string;
  slot: DynamicSlot;
  art: string | null;
  config: DynamicCosmeticConfig;
  name: string;
  mode: "hat" | "ring";
  /** Ajuste livre do chapéu na prévia: arrastar, setas, +/− e [ ]. */
  hatEdit?: HatEditHandlers;
}) {
  const [flash, setFlash] = useState<"hit" | "miss" | null>(null);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 700);
    return () => clearTimeout(t);
  }, [flash]);

  const frame =
    "relative grid w-full place-items-center overflow-hidden rounded-2xl border border-white/10";
  const box = `${frame} min-h-[220px] bg-[radial-gradient(circle_at_50%_30%,rgba(124,58,237,0.18),transparent_70%),#0d0b14]`;
  // Prévias panorâmicas (mesa, capa): só a proporção define a altura.
  const wide = `${frame} aspect-video`;
  const glow = config.glow ?? "rgba(167,139,250,0.3)";
  const accent = config.accent ?? "#a78bfa";

  if (slot === "nameplate") {
    const crown: CrownArt | null = art
      ? mode === "ring"
        ? { art, glow, accent, ring: art, ringScale: config.ringScale }
        : config.hatFit
          ? { art, glow, accent, hat: config.hatFit, medal: medalFromConfig(config.medal, accent) }
          : null
      : null;
    return (
      <div className={box}>
        <div className="flex items-end gap-8 pt-10">
          {/* Mesmas proporções do perfil (foto 88 · adereço 112), ampliadas 1,25× */}
          {hatEdit && crown ? (
            <HatDragArea size={110 * PROFILE_CROWN_RATIO} edit={hatEdit}>
              <PreviewAvatar size={110} crown={crown} crownSize={110 * PROFILE_CROWN_RATIO} />
            </HatDragArea>
          ) : (
            <PreviewAvatar size={110} crown={crown} crownSize={110 * PROFILE_CROWN_RATIO} />
          )}
          <div className="flex flex-col items-center gap-5 pb-2">
            <PreviewAvatar size={40} crown={crown} />
            <PreviewAvatar size={28} crown={crown} />
          </div>
        </div>
        {!art && (
          <p className="absolute bottom-3 text-[11px] text-foreground/45">
            Envie o PNG para ver no avatar
          </p>
        )}
        {art && hatEdit && (
          <p className="absolute bottom-2 px-3 text-center text-[10.5px] text-foreground/45">
            Arraste o avatar grande para mover · setas: ajuste fino · + − tamanho · [ ] girar
          </p>
        )}
      </div>
    );
  }

  if (slot === "decoration") {
    return (
      <div className={box}>
        <AuraRing size={120} profile={config.aura ? { ...config.aura, art } : null}>
          <div className="relative grid h-[100px] w-[100px] place-items-center rounded-full bg-gradient-to-br from-[#6d5bd0] to-[#2a2350] text-3xl font-bold text-white/80">
            A
          </div>
        </AuraRing>
      </div>
    );
  }

  if (slot === "table") {
    const tone =
      flash === "hit"
        ? config.table?.hitAccent
        : flash === "miss"
          ? config.table?.missAccent
          : null;
    return (
      <div className={`${wide} bg-[#0d0b14]`}>
        {art ? (
          <img src={art} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <p className="absolute bottom-3 text-[11px] text-foreground/45">Envie o wallpaper 16:9</p>
        )}
        <div className="absolute inset-0 bg-black/35" />
        <div
          className={`relative w-[46%] rounded-2xl border bg-black/55 px-3 py-5 text-center backdrop-blur-md transition`}
          style={{
            borderColor: tone ?? withAlpha(accent, 0.5),
            boxShadow: tone ? `0 0 28px ${tone}` : `0 0 18px ${withAlpha(accent, 0.25)}`,
          }}
        >
          <p className="text-[13px] font-semibold text-white">to learn</p>
          <p className="mt-1 text-[10px] text-white/55">toque para virar</p>
        </div>
        <div className="absolute bottom-2 right-2 flex gap-1.5">
          <button
            type="button"
            onClick={() => setFlash("hit")}
            className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10.5px] font-semibold text-emerald-200"
          >
            Acerto
          </button>
          <button
            type="button"
            onClick={() => setFlash("miss")}
            className="rounded-full bg-rose-500/20 px-2.5 py-1 text-[10.5px] font-semibold text-rose-200"
          >
            Erro
          </button>
        </div>
      </div>
    );
  }

  if (slot === "charm") {
    return (
      <div className={`${box} px-4 pb-4 pt-6`}>
        <CharmStage
          charm={{
            walletKey: `preview:${art ?? "none"}`,
            name: name || "Pingente",
            art,
            accent: config.accent ?? "#a78bfa",
            size: config.charm?.size ?? DEFAULT_CHARM.size,
            cord: config.charm?.cord ?? DEFAULT_CHARM.cord,
            side: config.charm?.side ?? DEFAULT_CHARM.side,
            bounce: config.charm?.bounce ?? DEFAULT_CHARM.bounce,
          }}
        />
      </div>
    );
  }

  if (slot === "profile_frame" || slot === "name_style") {
    const n = config.nameStyle;
    return (
      <div className={box}>
        <ProfileLookDemo
          frame={slot === "profile_frame" ? profileFrameDef(art, config) : null}
          nameStyle={n ?? null}
          sampleName={sampleName}
        />
      </div>
    );
  }

  if (slot === "emote") {
    return (
      <div className={box}>
        <EmoteStage art={art} name={name || "Emote"} />
      </div>
    );
  }

  if (slot === "player_card") {
    return (
      <div className={`${box} px-4 py-5`}>
        <PlayerCardStage
          card={{
            walletKey: "preview",
            name: name || "Cartão",
            art,
            accent,
            focusX: config.playerCard?.focusX ?? DEFAULT_PLAYER_CARD.focusX,
            focusY: config.playerCard?.focusY ?? DEFAULT_PLAYER_CARD.focusY,
            tallX: config.playerCard?.tallX ?? DEFAULT_PLAYER_CARD.tallX,
            tallY: config.playerCard?.tallY ?? DEFAULT_PLAYER_CARD.tallY,
          }}
        />
      </div>
    );
  }

  if (slot === "sound") {
    return (
      <div className={`${box} px-4`}>
        {config.sound && (
          <RadioPanel config={config.sound} color={config.accent ?? "#ff33a8"} name={name} />
        )}
      </div>
    );
  }

  if (slot === "overlay") {
    return (
      <div className={`${wide} bg-[linear-gradient(160deg,#2a1f4a,#0d0b14)]`}>
        {config.overlay && (
          <DynamicOverlay {...config.overlay} artUrl={art} />
        )}
        <p className="relative text-[11px] font-semibold uppercase tracking-widest text-white/40">
          Capa do perfil
        </p>
      </div>
    );
  }

  if (slot === "enemy_seal") {
    const seal = config.seal;
    return (
      <div className={box}>
        <div className="relative grid h-[200px] w-[150px] place-items-center overflow-hidden rounded-2xl border border-white/10 bg-black/50">
          {seal && (
            <EnemySealSigil
              theme={{
                key: "preview",
                name,
                color: seal.color,
                accent: "#0b0614",
                hitLabel: seal.hitLabel,
                missLabel: seal.missLabel,
                art: art ?? undefined,
              }}
            />
          )}
          <p className="relative text-[13px] font-semibold text-white">enemy</p>
        </div>
      </div>
    );
  }

  if (slot === "deck_frame") {
    const fit = config.deckFrame ?? DEFAULT_DECK_FRAME_FIT;
    const frame: DeckFrameDef = {
      walletKey: "preview",
      name,
      art,
      accent,
      glow,
      slice: fit.slice,
      width: fit.width,
      outset: fit.outset,
    };
    return (
      <div className={`${box} gap-4 px-5 py-6`}>
        <div className="relative w-full max-w-[260px]">
          <div
            className="relative overflow-hidden rounded-[26px] border border-white/10 bg-white/[0.05] p-4"
            style={deckFrameGlow(frame)}
          >
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[16px] bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white">
                <LayersIcon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[15px] font-bold text-white">Verbos irregulares</p>
                <p className="text-[12px] text-white/55">42 cartas</p>
              </div>
            </div>
            <div className="mt-4 h-1.5 w-full rounded-full bg-white/10">
              <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-600" />
            </div>
          </div>
          <DeckFrameOverlay frame={frame} radius={26} />
        </div>
        <div className="flex items-center gap-2 text-[11px] text-white/55">
          <span className="relative grid h-10 w-10 place-items-center rounded-[12px] bg-gradient-to-br from-violet-500 to-fuchsia-600 text-white">
            <LayersIcon className="h-4 w-4" />
            <DeckFrameOverlay frame={scaleDeckFrame(frame, 0.45)} radius={12} />
          </span>
          na lista
        </div>
      </div>
    );
  }

  const t = config.title;
  return (
    <div className={box}>
      <div className="flex flex-col items-center gap-1">
        <p className="text-lg font-bold text-white">Seu nome</p>
        {t?.text ? (
          <CosmeticTitle
            theme={{
              key: "preview",
              name,
              text: t.text,
              gradient: `linear-gradient(90deg,${t.from},${t.to},#ffffff,${t.to},${t.from})`,
            }}
          />
        ) : (
          <p className="text-[11px] text-foreground/45">Escreva o título</p>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ Campos ------------------------------ */

function ArtDrop({
  art,
  name = "arte",
  uploading,
  hint,
  onFile,
  onClear,
}: {
  art: string | null;
  /** Nome da peça nos botões. */
  name?: string;
  uploading: boolean;
  hint: string;
  onFile: (f: File | undefined) => void;
  onClear: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        onFile(e.dataTransfer.files?.[0]);
      }}
      className={`rounded-2xl border border-dashed p-3 transition ${over ? "border-primary bg-primary/10" : "border-white/15 bg-white/[0.02]"}`}
    >
      <input
        ref={ref}
        type="file"
        accept="image/png,image/webp,image/jpeg"
        className="hidden"
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => ref.current?.click()}
          disabled={uploading}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary/20 px-3 text-[13px] font-semibold text-primary transition hover:bg-primary/30 disabled:opacity-50"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {art ? `Trocar ${name}` : `Enviar ${name}`}
        </button>
        {art && (
          <button
            type="button"
            onClick={onClear}
            aria-label={`Remover ${name}`}
            className="grid h-11 w-11 place-items-center rounded-xl border border-white/10 bg-white/[0.04] text-foreground/70 hover:text-red-300"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[10.5px] text-foreground/50">{hint} · ou arraste aqui</p>
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className={LBL}>{label}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-[11px] text-foreground/60">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent"
        />
      </span>
    </label>
  );
}

function Slider({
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

function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <span className={LBL}>{label}</span>
      <div className="mt-1 flex flex-wrap gap-1 rounded-2xl border border-white/10 bg-black/30 p-1">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            aria-pressed={value === o.id}
            className={`min-h-9 flex-1 rounded-xl px-2.5 text-[12px] font-medium transition ${
              value === o.id
                ? "bg-primary/25 text-foreground"
                : "text-foreground/60 hover:text-foreground"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function round3(v: number) {
  return Math.round(v * 1000) / 1000;
}

/* ------------------------- Ajuste livre do chapéu ------------------------- */

type HatEditHandlers = {
  /** deslocamento em fração do diâmetro do avatar (x: + direita, y: + desce) */
  onDrag: (dx: number, dy: number) => void;
  onSize: (delta: number) => void;
  onRotate: (delta: number) => void;
};

/** Área arrastável em volta do avatar grande da prévia (mouse, toque e teclado). */
function HatDragArea({
  size,
  edit,
  children,
}: {
  size: number;
  edit: HatEditHandlers;
  children: React.ReactNode;
}) {
  const last = useRef<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  function onKeyDown(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 0.05 : 0.01;
    const map: Record<string, () => void> = {
      ArrowLeft: () => edit.onDrag(-step, 0),
      ArrowRight: () => edit.onDrag(step, 0),
      ArrowUp: () => edit.onDrag(0, -step),
      ArrowDown: () => edit.onDrag(0, step),
      "+": () => edit.onSize(e.shiftKey ? 0.1 : 0.02),
      "=": () => edit.onSize(0.02),
      "-": () => edit.onSize(-0.02),
      "[": () => edit.onRotate(-1),
      "]": () => edit.onRotate(1),
      "{": () => edit.onRotate(-5),
      "}": () => edit.onRotate(5),
    };
    const fn = map[e.key];
    if (fn) {
      e.preventDefault();
      e.stopPropagation();
      fn();
    }
  }

  return (
    <div
      role="application"
      aria-label="Ajustar posição do adereço: arraste ou use as setas"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        last.current = { x: e.clientX, y: e.clientY };
        setDragging(true);
      }}
      onPointerMove={(e) => {
        if (!last.current) return;
        const dx = (e.clientX - last.current.x) / size;
        const dy = (e.clientY - last.current.y) / size;
        last.current = { x: e.clientX, y: e.clientY };
        if (dx || dy) edit.onDrag(dx, dy);
      }}
      onPointerUp={() => {
        last.current = null;
        setDragging(false);
      }}
      onPointerCancel={() => {
        last.current = null;
        setDragging(false);
      }}
      className={`relative touch-none select-none rounded-full outline-none ring-offset-4 ring-offset-transparent focus-visible:ring-2 focus-visible:ring-primary/60 ${
        dragging ? "cursor-grabbing" : "cursor-grab"
      }`}
      title="Arraste para mover o adereço"
    >
      {children}
      {/* Mira no centro do avatar para ajudar a alinhar */}
      <span
        aria-hidden
        className={`pointer-events-none absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white/25 transition-opacity ${
          dragging ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

function HatControls({
  fit,
  seat,
  offsetX,
  rotate,
  flip,
  disabled,
  onFit,
  onSeat,
  onOffsetX,
  onRotate,
  onFlip,
  onNudge,
  onReset,
}: {
  fit: number;
  seat: number;
  offsetX: number;
  rotate: number;
  flip: boolean;
  disabled: boolean;
  onFit: (v: number) => void;
  onSeat: (v: number) => void;
  onOffsetX: (v: number) => void;
  onRotate: (v: number) => void;
  onFlip: () => void;
  onNudge: (dx: number, dy: number) => void;
  onReset: () => void;
}) {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  const signedPct = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`;
  const nudgeBtn =
    "grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-black/30 text-sm text-foreground/70 transition hover:border-white/25 hover:text-foreground active:scale-95 disabled:opacity-40";
  return (
    <div className={`space-y-3 ${disabled ? "pointer-events-none opacity-50" : ""}`}>
      <Slider label="Tamanho" value={fit} min={0.4} max={2.4} step={0.01} onChange={onFit} format={pct} />
      <Slider
        label="Altura (quanto desce na cabeça)"
        value={seat}
        min={-0.5}
        max={0.9}
        step={0.005}
        onChange={onSeat}
        format={pct}
      />
      <Slider
        label="Horizontal (esquerda ↔ direita)"
        value={offsetX}
        min={-0.6}
        max={0.6}
        step={0.005}
        onChange={onOffsetX}
        format={signedPct}
      />
      <Slider
        label="Inclinação"
        value={rotate}
        min={-45}
        max={45}
        step={0.5}
        onChange={onRotate}
        format={(v) => `${v > 0 ? "+" : ""}${v.toFixed(1)}°`}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="grid grid-cols-3 gap-1" aria-label="Ajuste fino">
          <span />
          <button type="button" className={nudgeBtn} onClick={() => onNudge(0, -0.01)} aria-label="Subir 1%">
            ↑
          </button>
          <span />
          <button type="button" className={nudgeBtn} onClick={() => onNudge(-0.01, 0)} aria-label="Esquerda 1%">
            ←
          </button>
          <button
            type="button"
            className={`${nudgeBtn} text-[10px]`}
            onClick={() => onOffsetX(0)}
            aria-label="Centralizar na horizontal"
            title="Centralizar"
          >
            ◎
          </button>
          <button type="button" className={nudgeBtn} onClick={() => onNudge(0.01, 0)} aria-label="Direita 1%">
            →
          </button>
          <span />
          <button type="button" className={nudgeBtn} onClick={() => onNudge(0, 0.01)} aria-label="Descer 1%">
            ↓
          </button>
          <span />
        </div>
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={onFlip}
            aria-pressed={flip}
            className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition ${
              flip
                ? "border-primary/50 bg-primary/15 text-primary"
                : "border-white/10 text-foreground/70 hover:text-foreground"
            }`}
          >
            ⇋ Espelhar
          </button>
          <button
            type="button"
            onClick={() => onRotate(0)}
            className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-foreground/70 transition hover:text-foreground"
          >
            Endireitar
          </button>
          <button
            type="button"
            onClick={onReset}
            className="rounded-full border border-white/10 px-3 py-1.5 text-[11px] text-foreground/70 transition hover:text-foreground"
          >
            Resetar encaixe
          </button>
        </div>
      </div>
      <p className="text-[10.5px] leading-relaxed text-foreground/45">
        Dica: clique no avatar grande e arraste. Com ele selecionado, as setas movem 1% (Shift = 5%), + e − mudam o
        tamanho e [ ] inclinam.
      </p>
    </div>
  );
}

/* ----------------------------- Aro Medalhão ----------------------------- */

function IdleControls({ value, onChange }: { value: HatIdle | ""; onChange: (v: HatIdle | "") => void }) {
  const options: { v: HatIdle | ""; label: string; hint: string }[] = [
    { v: "", label: "Parado", hint: "sem movimento" },
    { v: "sway", label: "Balanço", hint: "gira de leve no ponto de apoio" },
    { v: "float", label: "Flutuar", hint: "sobe e desce devagar" },
  ];
  const current = options.find((o) => o.v === value) ?? options[0];
  return (
    <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
      <span className={LBL}>Animação do adereço</span>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Animação do adereço">
        {options.map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={value === o.v}
            onClick={() => onChange(o.v)}
            className={`rounded-full border px-3 py-1 text-[11px] transition ${
              value === o.v
                ? "border-primary/50 bg-primary/15 text-primary"
                : "border-white/10 text-foreground/60 hover:text-foreground"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="text-[10.5px] text-foreground/45">
        {current.hint}. Aparece em todo lugar onde o adereço é usado.
      </p>
    </div>
  );
}

function MedalControls({
  on,
  color,
  followsAccent,
  intensity,
  onToggle,
  onColor,
  onFollowAccent,
  onIntensity,
}: {
  on: boolean;
  color: string;
  followsAccent: boolean;
  intensity: number;
  onToggle: () => void;
  onColor: (v: string) => void;
  onFollowAccent: () => void;
  onIntensity: (v: number) => void;
}) {
  const presets: { label: string; v: number }[] = [
    { label: "Prata", v: 0 },
    { label: "Suave", v: 0.45 },
    { label: "Cor", v: 1 },
    { label: "Brilhante", v: 1.4 },
  ];
  return (
    <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className={LBL}>Aro do avatar (Medalhão)</span>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          onClick={onToggle}
          className={`relative h-5 w-9 rounded-full transition ${on ? "bg-emerald-500" : "bg-white/15"}`}
          aria-label={on ? "Desligar aro" : "Ligar aro"}
        >
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
        </button>
      </div>
      {on ? (
        <>
          <ColorField label="Cor do aro" value={color} onChange={onColor} />
          {!followsAccent && (
            <button
              type="button"
              onClick={onFollowAccent}
              className="text-[11px] text-primary underline-offset-2 hover:underline"
            >
              Usar a mesma cor do adereço
            </button>
          )}
          <Slider
            label="Intensidade da cor"
            value={intensity}
            min={0}
            max={1.5}
            step={0.05}
            onChange={onIntensity}
            format={(v) => (v === 0 ? "prata" : `${Math.round(v * 100)}%`)}
          />
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onIntensity(p.v)}
                className={`rounded-full border px-2.5 py-1 text-[11px] transition ${
                  Math.abs(intensity - p.v) < 0.03
                    ? "border-primary/50 bg-primary/15 text-primary"
                    : "border-white/10 text-foreground/60 hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <p className="text-[10.5px] text-foreground/45">0% = metal prata · 100% = cor plena · acima disso a cor ganha brilho.</p>
        </>
      ) : (
        <p className="text-[10.5px] text-foreground/45">Sem aro: o avatar fica só com a foto e o adereço.</p>
      )}
    </div>
  );
}

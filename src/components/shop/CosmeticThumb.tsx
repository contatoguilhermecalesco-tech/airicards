// Miniatura de cosmético para qualquer lugar pequeno (cards, faixas, listas).
// Sempre mostra algo do próprio item: a arte, ou uma mini-cena desenhada a
// partir do que ele faz (partículas, aura, título, chama, selo, moldura...).
// Nunca cai num ícone genérico. Preenche o pai (relativo, overflow-hidden).
import { Flame, Radio } from "lucide-react";
import { DynamicThumb, hasDynamicThumb, thumbTitleSize } from "@/components/cosmetics/DynamicThumb";
import { DynamicOverlay } from "@/components/cosmetics/DynamicOverlay";
import { auraProfileByKey } from "@/lib/aura";
import { cosmeticArtFor } from "@/lib/cosmetic-art";
import { getDynamicCosmeticById, type OverlayKind } from "@/lib/cosmetic-registry";
import {
  STREAK_FLAME_THEMES,
  VICTORY_SPLASH_THEMES,
  enemySealByKey,
  titleThemeByKey,
} from "@/lib/eclipse-cosmetics";
import { getShopAssetOverride } from "@/lib/shop-asset-overrides";
import { payloadArt } from "@/lib/shop-upload";

type ThumbItem = { id: string; name?: string; payload?: unknown };

function payloadOf(item: ThumbItem): Record<string, unknown> {
  return ((item.payload ?? {}) as Record<string, unknown>) || {};
}

/** A arte própria do item (imagem), se houver. */
export function cosmeticThumbArt(item: ThumbItem): string | null {
  const p = payloadOf(item);
  return (
    getShopAssetOverride(item.id)?.art ??
    payloadArt(p) ??
    getDynamicCosmeticById(item.id)?.artUrl ??
    cosmeticArtFor(p) ??
    null
  );
}

function hueOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 360;
}

const BG = "absolute inset-0 bg-[linear-gradient(160deg,#2a1f4a,#0d0b14)]";

export function CosmeticThumb({ item, fit = "contain" }: { item: ThumbItem; fit?: "contain" | "cover" }) {
  const p = payloadOf(item);
  const slot = String(p.slot ?? "");
  const key = String(p.key ?? "");
  const art = cosmeticThumbArt(item);

  if (art) {
    return (
      <img
        src={art}
        alt=""
        loading="lazy"
        draggable={false}
        className={`absolute inset-0 h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"}`}
      />
    );
  }

  const dyn = getDynamicCosmeticById(item.id);
  if (dyn && hasDynamicThumb(dyn.walletKey)) {
    return (
      <span aria-hidden className={BG}>
        <DynamicThumb walletKey={dyn.walletKey} />
      </span>
    );
  }
  if (dyn?.config.seal) {
    return <SealThumb color={dyn.config.seal.color} label={dyn.config.seal.hitLabel} />;
  }

  switch (slot) {
    case "streak_flame": {
      const t = STREAK_FLAME_THEMES[key];
      if (t?.art) return <ArtImg src={t.art} />;
      return <FlameThumb color={t?.color ?? `hsl(${hueOf(key)} 85% 62%)`} accent={t?.accent ?? "#7f1027"} />;
    }
    case "enemy_seal": {
      const t = enemySealByKey(key);
      if (t?.art) return <ArtImg src={t.art} />;
      return <SealThumb color={t?.color ?? `hsl(${hueOf(key)} 80% 62%)`} label={t?.hitLabel ?? "SELO"} />;
    }
    case "title": {
      const t = titleThemeByKey(key);
      return (
        <TextThumb
          text={t?.text ?? item.name ?? key}
          gradient={t?.gradient ?? `linear-gradient(90deg, hsl(${hueOf(key)} 90% 70%), #fff)`}
        />
      );
    }
    case "victory_splash": {
      const t = VICTORY_SPLASH_THEMES[key];
      if (t?.art) return <ArtImg src={t.art} />;
      return (
        <span
          aria-hidden
          className="absolute inset-0 grid place-items-center px-1"
          style={{ background: `radial-gradient(circle at 50% 45%, ${t?.color ?? "#a78bfa"}66, #0d0b14 72%)` }}
        >
          <span className="line-clamp-2 text-center text-[9px] font-black uppercase leading-tight tracking-wider text-white">
            {t?.headline ?? "Vitória"}
          </span>
        </span>
      );
    }
    case "avatar_aura":
    case "decoration": {
      const a = auraProfileByKey(key);
      const ring = a?.ring ?? `hsl(${hueOf(key)} 85% 65%)`;
      return <AuraThumb ring={ring} secondary={a?.secondary ?? ring} />;
    }
    case "overlay":
    case "effect": {
      return (
        <span aria-hidden className={BG}>
          <DynamicOverlay kind={overlayKindFor(key)} color="#ffffff" color2="#e0e7ff" renderer="css" halo={false} density={14} size={0.8} />
        </span>
      );
    }
    case "deck_frame":
      return <FrameThumb hue={hueOf(key)} />;
    case "profile_badge":
      return <BadgeThumb hue={hueOf(key)} letter={(item.name ?? key).replace(/^Emblema\s+/i, "").charAt(0)} />;
    case "sound":
      return (
        <span aria-hidden className={`${BG} grid place-items-center`}>
          <Radio className="h-[45%] w-[45%]" style={{ color: `hsl(${hueOf(key)} 90% 70%)` }} strokeWidth={2.2} />
        </span>
      );
    default:
      return <MonogramThumb name={item.name ?? key} hue={hueOf(key || item.id)} />;
  }
}

function overlayKindFor(key: string): OverlayKind {
  if (/petal|sakura|lotus|flor/.test(key)) return "petals";
  if (/brasa|ember|fogo|chama|cinza/.test(key)) return "embers";
  if (/papel|paper|confete/.test(key)) return "paper";
  if (/nevoa|fog|bruma/.test(key)) return "fog";
  return "snow";
}

function ArtImg({ src }: { src: string }) {
  return <img src={src} alt="" loading="lazy" draggable={false} className="absolute inset-0 h-full w-full object-contain" />;
}

function AuraThumb({ ring, secondary }: { ring: string; secondary: string }) {
  return (
    <span aria-hidden className={`${BG} grid place-items-center`}>
      <span
        className="h-[62%] w-[62%] rounded-full"
        style={{
          background: `conic-gradient(${ring}, ${secondary}, ${ring})`,
          boxShadow: `0 0 14px ${ring}`,
          WebkitMask: "radial-gradient(closest-side, transparent 72%, #000 74%)",
          mask: "radial-gradient(closest-side, transparent 72%, #000 74%)",
        }}
      />
    </span>
  );
}

function FlameThumb({ color, accent }: { color: string; accent: string }) {
  return (
    <span
      aria-hidden
      className="absolute inset-0 grid place-items-center"
      style={{ background: `radial-gradient(circle at 50% 60%, ${color}55, #0d0b14 70%)` }}
    >
      <Flame className="h-[52%] w-[52%]" style={{ color, fill: accent, filter: `drop-shadow(0 0 6px ${color})` }} strokeWidth={2} />
    </span>
  );
}

function SealThumb({ color, label }: { color: string; label: string }) {
  return (
    <span aria-hidden className={`${BG} grid place-items-center`}>
      <span
        className="grid h-[66%] w-[66%] -rotate-12 place-items-center rounded-full border-2 border-dashed"
        style={{ borderColor: color, boxShadow: `0 0 12px ${color}66, inset 0 0 10px ${color}55` }}
      >
        <span className="max-w-full truncate px-0.5 text-[6px] font-black tracking-normal" style={{ color }}>
          {label}
        </span>
      </span>
    </span>
  );
}

function TextThumb({ text, gradient }: { text: string; gradient: string }) {
  return (
    <span aria-hidden className={`${BG} grid place-items-center px-[10%] [container-type:inline-size]`}>
      <span
        className="line-clamp-3 bg-clip-text text-center font-black uppercase leading-tight tracking-wider text-transparent"
        style={{ backgroundImage: gradient, fontSize: thumbTitleSize(text) }}
      >
        {text}
      </span>
    </span>
  );
}

function FrameThumb({ hue }: { hue: number }) {
  const c = `hsl(${hue} 80% 65%)`;
  return (
    <span aria-hidden className={`${BG} grid place-items-center`}>
      <span
        className="h-[64%] w-[50%] rounded-[6px] bg-gradient-to-br from-violet-500/70 to-fuchsia-600/70"
        style={{ outline: `2px solid ${c}`, outlineOffset: 2, boxShadow: `0 0 12px ${c}88, inset 0 0 0 2px ${c}` }}
      />
    </span>
  );
}

function BadgeThumb({ hue, letter }: { hue: number; letter: string }) {
  const c = `hsl(${hue} 80% 62%)`;
  return (
    <span aria-hidden className={`${BG} grid place-items-center`}>
      <svg viewBox="0 0 40 40" className="h-[66%] w-[66%]" style={{ filter: `drop-shadow(0 0 6px ${c})` }}>
        <path d="M13 2 H27 L24 13 H16 Z" fill={`hsl(${hue} 60% 35%)`} />
        <circle cx="20" cy="25" r="12" fill={c} stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />
        <circle cx="20" cy="25" r="8.5" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
        <text x="20" y="29.5" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1a1027" fontFamily="ui-sans-serif, system-ui">
          {letter.toUpperCase()}
        </text>
      </svg>
    </span>
  );
}

function MonogramThumb({ name, hue }: { name: string; hue: number }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden
      className="absolute inset-0 grid place-items-center"
      style={{ background: `linear-gradient(150deg, hsl(${hue} 60% 38%), hsl(${(hue + 40) % 360} 55% 14%))` }}
    >
      <span className="text-[13px] font-black tracking-wider text-white/90">{initials || "✦"}</span>
    </span>
  );
}

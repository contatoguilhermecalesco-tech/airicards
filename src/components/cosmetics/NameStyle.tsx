// Estilo do nome (slot `name_style`): letra, cores e efeito do nome no perfil
// e na lista de amigos.
import { useEffect } from "react";
import { getDynamicCosmetic, type NameEffect, type NameFont } from "@/lib/cosmetic-registry";

export const NAME_FONTS: { id: NameFont; label: string; family: string; google?: string }[] = [
  { id: "app", label: "Do app", family: "inherit" },
  { id: "fofa", label: "Fofa", family: '"Baloo 2", sans-serif', google: "Baloo+2:wght@700" },
  { id: "gotica", label: "Gótica", family: '"Grenze Gotisch", serif', google: "Grenze+Gotisch:wght@700" },
  { id: "pixel", label: "Pixel", family: '"Pixelify Sans", monospace', google: "Pixelify+Sans:wght@700" },
  { id: "manuscrita", label: "Manuscrita", family: '"Pacifico", cursive', google: "Pacifico" },
];

export const NAME_EFFECTS: { id: NameEffect; label: string }[] = [
  { id: "gradient", label: "Degradê" },
  { id: "neon", label: "Neon" },
  { id: "outline", label: "Contorno" },
];

export type NameStyleDef = { font: NameFont; effect: NameEffect; from: string; to: string };

export function nameStyleByKey(walletKey: string | null | undefined): NameStyleDef | null {
  const dyn = getDynamicCosmetic(walletKey);
  if (!dyn || dyn.slot !== "name_style") return null;
  const n = dyn.config.nameStyle;
  return { font: n?.font ?? "app", effect: n?.effect ?? "gradient", from: n?.from ?? dyn.config.accent ?? "#c4b5fd", to: n?.to ?? "#ffffff" };
}

/** Baixa a letra só quando alguém usa. */
function loadNameFont(google: string | undefined) {
  if (!google || typeof document === "undefined") return;
  const id = `name-font-${google.replace(/\W+/g, "-")}`;
  if (document.getElementById(id)) return;
  const l = document.createElement("link");
  l.id = id;
  l.rel = "stylesheet";
  l.href = `https://fonts.googleapis.com/css2?family=${google}&display=swap`;
  document.head.appendChild(l);
}

export function StyledName({ name, look }: { name: string; look: NameStyleDef | null }) {
  const font = NAME_FONTS.find((f) => f.id === look?.font);
  useEffect(() => loadNameFont(font?.google), [font?.google]);
  if (!look) return <>{name}</>;
  const base: React.CSSProperties = { fontFamily: font?.family };
  if (look.effect === "neon")
    return (
      <span style={{ ...base, color: look.to, textShadow: `0 0 4px ${look.from}, 0 0 11px ${look.from}, 0 0 20px ${look.from}99` }}>{name}</span>
    );
  if (look.effect === "outline")
    return (
      <span style={{ ...base, color: look.to, WebkitTextStroke: `4px ${look.from}`, paintOrder: "stroke fill" }}>{name}</span>
    );
  return (
    <span
      className="inline-block bg-clip-text pr-0.5 text-transparent motion-safe:animate-[titleShift_5200ms_linear_infinite]"
      style={{ ...base, backgroundImage: `linear-gradient(90deg, ${look.from}, ${look.to}, ${look.from})`, backgroundSize: "220% 100%" }}
    >
      {name}
    </span>
  );
}

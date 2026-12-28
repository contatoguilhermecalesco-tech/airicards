// Arte do destaque do Início, com enquadramento próprio para celular e PC.
import type { CSSProperties } from "react";
import type { ArtFrame } from "@/lib/battle-pass";

export function HeroArt({ art, frame }: { art: string; frame: ArtFrame }) {
  const vars = {
    "--hero-m": `${frame.mx}% ${frame.my}%`,
    "--hero-d": `${frame.dx}% ${frame.dy}%`,
    "--hero-mz": frame.mz,
    "--hero-dz": frame.dz,
  } as CSSProperties;
  return (
    <div key={art} aria-hidden className="home-hero-art pointer-events-none absolute right-0 -top-24 -z-10 h-[calc(100%+6rem)] w-full overflow-hidden lg:max-w-[1240px]">
      <img
        src={art}
        alt=""
        fetchPriority="high"
        style={vars}
        className="h-full w-full origin-(--hero-m) scale-(--hero-mz) object-cover object-(--hero-m) lg:origin-(--hero-d) lg:scale-(--hero-dz) lg:object-(--hero-d)"
      />
    </div>
  );
}

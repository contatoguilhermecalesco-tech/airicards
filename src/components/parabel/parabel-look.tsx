// Visual dos episódios do Parabel: cor da prateleira, ícone e arte (se existir).
// Para pôr arte, salve em src/assets/parabel/<id>.webp (ex.: hotel.webp). Não precisa mexer em código.
import type { CSSProperties } from "react";
import {
  BedDouble, BriefcaseBusiness, CalendarClock, CarTaxiFront, CreditCard, KeyRound, Mail, MessageCircle,
  Phone, Plane, Presentation, ShoppingBag, Star, Stethoscope, UtensilsCrossed, type LucideIcon,
} from "lucide-react";

import type { ParabelEpisode, ParabelShelf } from "@/lib/parabel-episodes";

const FILES = import.meta.glob<string>("/src/assets/parabel/*.{webp,png,jpg}", { eager: true, query: "?url", import: "default" });

export function episodeArt(id: string): string | undefined {
  return Object.entries(FILES).find(([path]) => path.split("/").pop()?.replace(/\.\w+$/, "") === id)?.[1];
}

const TINT: Record<ParabelShelf, string> = {
  travel: "var(--study-reading)",
  daily: "var(--study-speaking)",
  work: "var(--study-writing)",
  contact: "var(--study-listening)",
};

/** Define a cor do episódio como --tint para tudo o que está dentro. */
export function tintStyle(ep: ParabelEpisode): CSSProperties {
  return { "--tint": TINT[ep.shelf] } as CSSProperties;
}

const ICONS: Record<string, LucideIcon> = {
  hotel: BedDouble, airport: Plane, hosting: KeyRound, restaurant: UtensilsCrossed, driver: CarTaxiFront,
  shopping: ShoppingBag, doctor: Stethoscope, interview: BriefcaseBusiness, meeting: Presentation, call: Phone,
  email: Mail, message: MessageCircle, appointment: CalendarClock, billing: CreditCard,
};

export function EpisodeIcon({ id, className }: { id: string; className?: string }) {
  const Icon = ICONS[id] ?? MessageCircle;
  return <Icon aria-hidden className={className} strokeWidth={1.6} />;
}

/** Rosto da personagem: a arte do episódio ou a inicial do nome. */
export function CharacterFace({ ep, className = "h-10 w-10 text-[16px]" }: { ep: ParabelEpisode; className?: string }) {
  const art = episodeArt(ep.id);
  const initial = ep.character.name.replace(/^(Dr|Mr|Mrs|Ms)\.\s*/, "").charAt(0);
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center overflow-hidden rounded-full font-bold text-[#121116] ${className}`} style={{ background: "var(--tint)" }}>
      {art ? <img src={art} alt="" className="h-full w-full object-cover object-top" /> : initial}
    </span>
  );
}

export function Stars({ value, className = "h-4 w-4" }: { value: number; className?: string }) {
  return (
    <span role="img" aria-label={`${value} de 3 estrelas`} className="inline-flex gap-0.5">
      {[1, 2, 3].map((n) => (
        <Star key={n} aria-hidden className={`${className} ${n <= value ? "fill-amber-300 text-amber-300" : "text-white/35"}`} strokeWidth={1.8} />
      ))}
    </span>
  );
}

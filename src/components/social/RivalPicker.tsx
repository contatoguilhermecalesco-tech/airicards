// Abas para escolher o rival (duelo 1v1, carta secreta, aposta, presentes).
// Só aparece quando há mais de um outro perfil no app.
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { othersOf, profileMeta, setRival, useRival } from "@/lib/social-store";

export function RivalPicker({
  meId,
  className = "",
  verb = "Contra",
}: {
  meId: string;
  className?: string;
  /** "Contra" no duelo, "Para" em presentes. */
  verb?: string;
}) {
  const rival = useRival(meId);
  const others = othersOf(meId);
  if (others.length < 2) return null;
  return (
    <div role="tablist" aria-label="Escolher rival" className={`flex gap-2 overflow-x-auto ${className}`}>
      {others.map((id) => {
        const p = profileMeta(id);
        const active = id === rival;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setRival(meId, id)}
            className={`flex min-h-10 shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-[13px] font-semibold transition active:scale-[0.97] ${
              active
                ? "border-primary/60 bg-primary/15 text-foreground"
                : "border-white/[0.08] bg-white/[0.03] text-muted-foreground hover:text-foreground"
            }`}
          >
            <ProfileAvatar profileId={id} initial={p.initial} gradient={p.gradient} size={28} fontScale={0.42} />
            {verb} {p.name}
          </button>
        );
      })}
    </div>
  );
}

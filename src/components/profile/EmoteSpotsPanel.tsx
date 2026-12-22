// Equipar emotes por lugar: escolha um emote para o perfil, outro para a
// lista de amigos e outro para o duelo (ou o mesmo em todos).
import { useMemo, useState } from "react";
import { Ban, Check, Loader2, MessageCircle, Swords, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { orderEmoteKeys } from "@/lib/duel-emote-rules";
import { emoteByKey } from "@/lib/duel-emotes";
import { useCosmeticRegistryVersion } from "@/lib/cosmetic-registry";
import { EMOTE_NONE, EMOTE_SPOTS, emoteForSpot, type EmoteSpot } from "@/lib/emote-spots";
import { setEmoteSpot, useWallet } from "@/lib/wallet-store";

const SPOT_ICON: Record<EmoteSpot, typeof UserRound> = { profile: UserRound, friends: Users, duel: Swords };

export function EmoteSpotsPanel() {
  useCosmeticRegistryVersion();
  const wallet = useWallet();
  const [spot, setSpot] = useState<EmoteSpot>("profile");
  const [busy, setBusy] = useState<string | null>(null);

  const emotes = useMemo(
    () => orderEmoteKeys(wallet.cosmetics).map(emoteByKey).filter((e): e is NonNullable<typeof e> => !!e),
    [wallet.cosmetics],
  );
  const meta = EMOTE_SPOTS.find((s) => s.id === spot)!;
  const current = emoteForSpot(wallet, spot);

  async function choose(key: string) {
    setBusy(key);
    try {
      await setEmoteSpot(spot, key);
    } catch {
      toast.error("Não consegui salvar. Tente de novo.");
    } finally {
      setBusy(null);
    }
  }

  async function useEverywhere() {
    if (!current) return;
    setBusy("all");
    try {
      for (const s of EMOTE_SPOTS) await setEmoteSpot(s.id, current);
      toast.success(`${emoteByKey(current)?.name ?? "Emote"} em todos os lugares`);
    } catch {
      toast.error("Não consegui salvar. Tente de novo.");
    } finally {
      setBusy(null);
    }
  }

  // Bandeja do duelo: o escolhido primeiro, depois os outros.
  const trayArts = orderEmoteKeys(wallet.cosmetics, emoteForSpot(wallet, "duel"))
    .slice(0, 3)
    .map((k) => emoteByKey(k)?.art)
    .filter((a): a is string => !!a);
  // Onde cada emote está em uso (para as marcas da grade).
  const usedIn = (key: string) => EMOTE_SPOTS.filter((sp) => emoteForSpot(wallet, sp.id) === key).map((sp) => sp.id);

  const allSame = EMOTE_SPOTS.every((s) => emoteForSpot(wallet, s.id) === current);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
        <MessageCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
        Escolha um emote para cada lugar do app.
      </div>

      {/* Lugares */}
      <div role="tablist" aria-label="Lugar do emote" className="grid grid-cols-3 gap-2">
        {EMOTE_SPOTS.map((s) => {
          const Icon = SPOT_ICON[s.id];
          const e = emoteByKey(emoteForSpot(wallet, s.id));
          const active = s.id === spot;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSpot(s.id)}
              className={`relative flex flex-col items-center gap-1.5 rounded-2xl border px-1.5 pb-2.5 pt-1.5 text-center transition active:scale-[0.97] ${
                active ? "border-violet-400/70 bg-violet-500/10 ring-1 ring-violet-400/40" : "border-border bg-profile-base/60 hover:border-foreground/25"
              }`}
            >
              <SpotPreview spot={s.id} art={e?.art ?? null} avatarUrl={wallet.avatarUrl} trayArts={trayArts} />
              <span className="flex items-center gap-1 text-[11.5px] font-semibold text-foreground">
                <Icon className="h-3 w-3 text-muted-foreground" strokeWidth={2.5} />
                {s.label}
              </span>
              <span className="line-clamp-1 text-[10.5px] text-muted-foreground">{e?.name ?? (s.allowNone ? "Nenhum" : "Padrão")}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-profile-base px-3 py-2">
        <p className="text-[11.5px] leading-snug text-foreground/75">{meta.hint}</p>
        {current && !allSame && (
          <button
            type="button"
            onClick={() => void useEverywhere()}
            disabled={busy !== null}
            className="shrink-0 rounded-full border border-border bg-profile-panel px-3 py-1 text-[11px] font-semibold text-foreground/85 transition hover:border-foreground/25 active:scale-95 disabled:opacity-50"
          >
            {busy === "all" ? <Loader2 className="h-3 w-3 animate-spin" /> : "Usar em todos"}
          </button>
        )}
      </div>

      {/* Emotes */}
      <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 xl:grid-cols-5">
        {meta.allowNone && (
          <li>
            <Choice selected={current === null} busy={busy === EMOTE_NONE} onClick={() => void choose(EMOTE_NONE)} label="Nenhum">
              <Ban className="h-7 w-7 text-white/35" strokeWidth={2} />
            </Choice>
          </li>
        )}
        {emotes.map((e) => (
          <li key={e.key}>
            <Choice selected={current === e.key} busy={busy === e.key} onClick={() => void choose(e.key)} label={e.name} usedIn={usedIn(e.key)}>
              <img src={e.art} alt="" className="h-14 w-14 object-contain" draggable={false} />
            </Choice>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Choice({
  selected,
  busy,
  onClick,
  label,
  usedIn = [],
  children,
}: {
  selected: boolean;
  busy: boolean;
  onClick: () => void;
  label: string;
  usedIn?: EmoteSpot[];
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || selected}
      aria-pressed={selected}
      className={`relative flex h-full w-full flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition active:scale-[0.97] disabled:cursor-default ${
        selected ? "border-emerald-400/45 bg-emerald-400/[0.07]" : "border-border bg-profile-base/60 hover:border-foreground/25"
      }`}
    >
      {usedIn.length > 0 && (
        <span className="absolute left-1.5 top-1.5 flex gap-0.5" aria-label={`Em uso: ${usedIn.map((u) => EMOTE_SPOTS.find((x) => x.id === u)!.label).join(", ")}`}>
          {usedIn.map((u) => {
            const I = SPOT_ICON[u];
            return (
              <span key={u} className="grid h-[18px] w-[18px] place-items-center rounded-full bg-violet-500/85" title={EMOTE_SPOTS.find((x) => x.id === u)!.label}>
                <I className="h-2.5 w-2.5 text-white" strokeWidth={2.75} />
              </span>
            );
          })}
        </span>
      )}
      {selected && (
        <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-emerald-400/90">
          <Check className="h-3 w-3 text-black" strokeWidth={3} />
        </span>
      )}
      <span className="grid h-16 w-16 place-items-center">{busy ? <Loader2 className="h-5 w-5 animate-spin text-white/60" /> : children}</span>
      <span className="line-clamp-2 text-[11.5px] font-semibold leading-tight text-foreground">{label}</span>
      <span className={`text-[10px] font-semibold ${selected ? "text-emerald-300" : "text-muted-foreground"}`}>
        {selected ? "Equipado aqui" : "Equipar"}
      </span>
    </button>
  );
}

/** Miniatura de onde o emote aparece: foto com balão, cartão de amigo ou bandeja do duelo. */
function SpotPreview({
  spot,
  art,
  avatarUrl,
  trayArts,
}: {
  spot: EmoteSpot;
  art: string | null;
  avatarUrl: string;
  trayArts: string[];
}) {
  const face = (size: number) => (
    <span
      className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-indigo-500 to-violet-600"
      style={{ width: size, height: size }}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="h-full w-full object-cover" draggable={false} />
      ) : (
        <UserRound className="h-1/2 w-1/2 text-white/80" strokeWidth={2.25} />
      )}
    </span>
  );
  const bubble = (size: number) =>
    art ? (
      <span className="emote-bubble absolute z-10 grid place-items-center" style={{ width: size, height: size, top: -4, right: -size * 0.5 }}>
        <img src={art} alt="" className="h-[86%] w-[86%] object-contain" draggable={false} />
      </span>
    ) : null;

  return (
    <span className="relative grid h-[80px] w-full place-items-center overflow-hidden rounded-xl border border-white/[0.06] bg-gradient-to-b from-white/[0.05] to-black/30">
      {spot === "profile" && (
        <span className="relative">
          {face(48)}
          {bubble(28)}
        </span>
      )}
      {spot === "friends" && (
        <span className="flex w-[88%] items-center gap-1.5 rounded-lg border border-white/10 bg-[#141318] px-1.5 py-1.5">
          <span className="relative mr-2">
            {face(28)}
            {bubble(18)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-2 w-4/5 rounded-full bg-white/50" />
            <span className="h-1 w-3/5 rounded-full bg-white/20" />
          </span>
        </span>
      )}
      {spot === "duel" && (
        <span className="flex items-end gap-1 rounded-full border border-white/10 bg-black/50 px-1.5 py-1">
          {trayArts.map((a, i) => (
            <span
              key={i}
              className={`grid place-items-center rounded-full ${i === 0 ? "h-10 w-10 bg-violet-500/30 ring-1 ring-violet-300/70" : "h-7 w-7 bg-white/[0.06] opacity-70"}`}
            >
              <img src={a} alt="" className="h-[85%] w-[85%] object-contain" draggable={false} />
            </span>
          ))}
        </span>
      )}
      {!art && spot !== "duel" && (
        <span className="absolute bottom-1 right-1 grid h-4 w-4 place-items-center rounded-full bg-black/60">
          <Ban className="h-2.5 w-2.5 text-white/50" strokeWidth={2.5} />
        </span>
      )}
    </span>
  );
}

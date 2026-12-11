// Admin → Recursos do app: liga e desliga funções inteiras.
import { Gift, Globe, Loader2, Sparkles, Swords, type LucideIcon } from "lucide-react";
import { useState } from "react";

import { FEATURE_SETTING, setSetting, useAppSettings, type FeatureKey } from "@/lib/app-settings";

const FEATURES: { key: FeatureKey; label: string; Icon: LucideIcon; color: string; off: string }[] = [
  {
    key: "duels",
    label: "Duelos e apostas",
    Icon: Swords,
    color: "#f87171",
    off: "Some a aba Duelo do Social, os botões \"Duelar\", o item do duelo na Home e as missões de duelo. Quem abrir /duel vê um aviso. Placar e histórico ficam guardados.",
  },
  {
    key: "marketplace",
    label: "Marketplace",
    Icon: Globe,
    color: "#38bdf8",
    off: "Some o botão Marketplace da Biblioteca e a página mostra um aviso. Os decks já importados continuam na biblioteca de cada um.",
  },
  {
    key: "gifts",
    label: "Presentes",
    Icon: Gift,
    color: "#e879f9",
    off: "Some o \"Presentear\" dos amigos, da Loja, das cartas e dos fragmentos. Presentes que já chegaram continuam aparecendo. O Admin ainda pode presentear.",
  },
  {
    key: "forge",
    label: "Forja e fragmentos",
    Icon: Sparkles,
    color: "#d8b4fe",
    off: "Some do menu, a página /forja mostra um aviso, a revisão para de soltar fragmentos e o atalho nas notificações some. Os fragmentos ficam guardados.",
  },
];

export function FeaturesAdminSection() {
  const settings = useAppSettings();
  const [busy, setBusy] = useState<FeatureKey | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function toggle(key: FeatureKey) {
    const setting = FEATURE_SETTING[key];
    setBusy(key);
    setErr(null);
    try {
      await setSetting(setting, !settings[setting]);
    } catch (e) {
      console.error(e);
      setErr("Não foi possível salvar agora.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="glass-panel rounded-3xl border p-6">
      <div className="mb-5">
        <h2 className="text-lg font-semibold">Recursos do app</h2>
        <p className="text-xs text-muted-foreground">
          Ligue ou desligue funções inteiras para todos os perfis. Vale na hora, e nada é apagado.
        </p>
        {err && <p className="mt-2 text-xs text-rose-400">{err}</p>}
      </div>

      <div className="space-y-3">
        {FEATURES.map(({ key, label, Icon, color, off }) => {
          const on = settings[FEATURE_SETTING[key]];
          return (
            <div key={key} className="flex items-start gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl"
                style={{ color, background: `${color}26`, boxShadow: `inset 0 0 0 1px ${color}40` }}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">{label}</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      on ? "bg-emerald-400/15 text-emerald-300" : "bg-white/[0.06] text-white/50"
                    }`}
                  >
                    {on ? "Ligado" : "Desligado"}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground/70">Ao desligar: </span>
                  {off}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={label}
                disabled={busy !== null}
                onClick={() => toggle(key)}
                className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-emerald-500" : "bg-white/15"} disabled:opacity-60`}
              >
                <span
                  className={`absolute top-1 grid h-5 w-5 place-items-center rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`}
                >
                  {busy === key && <Loader2 className="h-3 w-3 animate-spin text-black/60" />}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

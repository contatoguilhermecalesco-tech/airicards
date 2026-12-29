// Admin → Tela de atualização: liga/desliga a tela "Instalar atualização",
// define a versão anunciada e pode mostrar a tela de novo para todos.
import { Check, Clock, Eye, Loader2, PartyPopper, RefreshCw, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { confirmAction } from "@/components/ConfirmAction";
import { previewSeasonWelcome } from "@/components/season/SeasonWelcomeOverlay";
import { previewUpdateScreen } from "@/components/UpdateInstaller";
import { setSetting, useAppSettings } from "@/lib/app-settings";
import { APP_VERSION } from "@/lib/app-version";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { supabase } from "@/integrations/supabase/client";
import { PROFILES } from "@/lib/profile";
import { cleanInstalledUpdate, type InstalledUpdate } from "@/lib/wallet-store";

const VERSION_RE = /^\d+(\.\d+){1,3}$/;

function bump(v: string, part: "patch" | "minor" | "major") {
  const [a = 0, b = 0, c = 0] = v.split(".").map((n) => parseInt(n, 10) || 0);
  if (part === "major") return `${a + 1}.0.0`;
  if (part === "minor") return `${a}.${b + 1}.0`;
  return `${a}.${b}.${c + 1}`;
}

function ago(at: number) {
  const min = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (min < 1) return "agora há pouco";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

function when(at: number) {
  return new Date(at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** Quem já concluiu a tela "Instalar atualização" (gravado na carteira de cada perfil). */
function InstalledList({ version, stamp, enabled }: { version: string; stamp: string; enabled: boolean }) {
  const [rows, setRows] = useState<Record<string, InstalledUpdate | null> | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from("wallets")
        .select("profile_id, inventory")
        .in("profile_id", PROFILES.map((p) => p.id));
      const next: Record<string, InstalledUpdate | null> = {};
      for (const r of (data ?? []) as { profile_id: string; inventory: { installedUpdate?: unknown } | null }[]) {
        next[r.profile_id] = cleanInstalledUpdate(r.inventory?.installedUpdate);
      }
      setRows(next);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, stamp]);

  const done = rows ? PROFILES.filter((p) => rows[p.id]?.version === stamp).length : 0;

  return (
    <div className="border-t border-white/[0.06] pt-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-foreground">Quem já instalou a v{version}</p>
        <button
          type="button"
          onClick={() => void load()}
          aria-label="Atualizar lista"
          className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          {rows ? `${done} de ${PROFILES.length}` : "…"}
        </button>
      </div>
      {!enabled && (
        <p className="mt-0.5 text-xs text-muted-foreground">A tela está desligada: ninguém instala enquanto ela estiver assim.</p>
      )}

      <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className="h-full rounded-full bg-emerald-400 transition-all duration-500"
          style={{ width: `${rows ? (done / PROFILES.length) * 100 : 0}%` }}
        />
      </div>

      <ul className="mt-2 divide-y divide-white/[0.05]">
        {PROFILES.map((p) => {
          const r = rows?.[p.id] ?? null;
          const ok = r?.version === stamp;
          const old = r && !ok ? r.version.split("#")[0] : null;
          return (
            <li key={p.id} className="flex items-center gap-3 py-2.5">
              <ProfileAvatar profileId={p.id} initial={p.initial} gradient={p.gradient} size={32} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{p.name}</p>
                <p className="text-xs text-muted-foreground" title={r ? when(r.at) : undefined}>
                  {!rows
                    ? "Carregando…"
                    : ok
                      ? `Instalou ${ago(r!.at)} · ${when(r!.at)}`
                      : old
                        ? `Ainda não · está na v${old}`
                        : "Ainda não instalou"}
                </p>
              </div>
              {rows &&
                (ok ? (
                  <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-400">
                    <Check className="h-3.5 w-3.5" /> Instalou
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" /> Pendente
                  </span>
                ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function UpdateScreenAdminSection() {
  const control = useAppSettings().update_screen;
  const current = control.version || APP_VERSION;
  const [draft, setDraft] = useState(current);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => setDraft(current), [current]);

  async function save(next: Partial<typeof control>, label: string) {
    setBusy(label);
    setMsg(null);
    try {
      await setSetting("update_screen", { ...control, ...next });
      return true;
    } catch (e) {
      console.error(e);
      setMsg("Não foi possível salvar agora.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function publishVersion() {
    const v = draft.trim().replace(/^v/i, "");
    if (!VERSION_RE.test(v)) {
      setMsg("Use o formato 4.3.1");
      return;
    }
    if (v === current) return;
    const ok = await confirmAction({
      title: `Lançar a v${v}?`,
      subject: `airi v${v}`,
      description: control.enabled
        ? "Todos vão ver a tela de instalar atualização na próxima vez que abrirem o app. A versão também muda em Sobre e nos textos prontos."
        : "A versão muda em Sobre e nos textos prontos. A tela de atualização está desligada, então ninguém vai vê-la.",
      confirmLabel: "Lançar",
      kind: "warn",
    });
    if (!ok) return;
    if (await save({ version: v, nonce: 0 }, "version")) setMsg(`v${v} lançada.`);
  }

  async function showAgain() {
    const ok = await confirmAction({
      title: "Mostrar a tela de novo para todos?",
      subject: `airi v${current}`,
      description: "Quem já instalou esta versão vai ver a tela de instalar de novo na próxima vez que abrir o app.",
      confirmLabel: "Mostrar de novo",
      kind: "warn",
    });
    if (!ok) return;
    if (await save({ nonce: Date.now() }, "again")) setMsg("Na próxima abertura, todos veem a tela de novo.");
  }

  const on = control.enabled;
  const draftValid = VERSION_RE.test(draft.trim().replace(/^v/i, ""));

  return (
    <section className="space-y-6 py-1">
      <div>
        <h2 className="text-sm font-semibold text-foreground">Tela de atualização</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          A tela "Instalar atualização" com a Airi, que aparece uma vez por versão ao abrir o app.
        </p>
      </div>

      {/* Ligar / desligar */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground">Mostrar ao abrir o app</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {on ? "Ligada: aparece quando sai uma versão nova." : "Desligada: ninguém vê a tela, mesmo com versão nova."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Mostrar a tela de atualização"
          disabled={busy !== null}
          onClick={() => void save({ enabled: !on }, "toggle")}
          className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition ${on ? "bg-emerald-500" : "bg-white/15"} disabled:opacity-60`}
        >
          <span className={`absolute top-1 grid h-5 w-5 place-items-center rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`}>
            {busy === "toggle" && <Loader2 className="h-3 w-3 animate-spin text-black/60" />}
          </span>
        </button>
      </div>

      {/* Versão */}
      <div className="border-t border-white/[0.06] pt-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium text-foreground">Versão do app</p>
          <span className="text-xs text-muted-foreground">
            Atual: <span className="font-semibold tabular-nums text-foreground">v{current}</span>
          </span>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Lançar uma versão nova mostra a tela para todos e muda a versão em Sobre e nos textos prontos.
        </p>

        <div className="mt-3 flex gap-1.5">
          {(["patch", "minor", "major"] as const).map((part) => {
            const v = bump(current, part);
            return (
              <button
                key={part}
                type="button"
                onClick={() => setDraft(v)}
                className={`rounded-full px-3 py-1.5 text-xs tabular-nums transition ${draft === v ? "bg-primary/15 font-semibold text-primary" : "bg-white/[0.04] text-muted-foreground hover:text-foreground"}`}
              >
                v{v}
              </button>
            );
          })}
        </div>

        <div className="mt-2 flex gap-2">
          <div className="flex min-w-0 flex-1 items-center rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 focus-within:border-primary/60">
            <span className="text-sm text-muted-foreground">v</span>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              inputMode="decimal"
              placeholder="4.3.1"
              aria-label="Nova versão"
              className="min-w-0 flex-1 bg-transparent py-2.5 pl-0.5 text-sm tabular-nums text-foreground outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void publishVersion()}
            disabled={busy !== null || !draftValid || draft.trim().replace(/^v/i, "") === current}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition disabled:opacity-40"
          >
            {busy === "version" && <Loader2 className="h-4 w-4 animate-spin" />}
            Lançar
          </button>
        </div>
        {control.version && control.version !== APP_VERSION && (
          <button
            type="button"
            onClick={() => void save({ version: "", nonce: 0 }, "reset")}
            className="mt-2 text-[11.5px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Voltar para a versão do código (v{APP_VERSION})
          </button>
        )}
      </div>

      <InstalledList
        version={current}
        stamp={control.nonce ? `${current}#${control.nonce}` : current}
        enabled={control.enabled}
      />

      {/* Ações */}
      <div className="space-y-1 border-t border-white/[0.06] pt-5">
        <button
          type="button"
          onClick={previewUpdateScreen}
          className="flex w-full items-center gap-3 rounded-xl px-1 py-2.5 text-left transition hover:bg-white/[0.03]"
        >
          <Eye className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">Ver prévia</span>
            <span className="block text-xs text-muted-foreground">Abre a tela só aqui, sem avisar ninguém.</span>
          </span>
        </button>
        <button
          type="button"
          onClick={previewSeasonWelcome}
          className="flex w-full items-center gap-3 rounded-xl px-1 py-2.5 text-left transition hover:bg-white/[0.03]"
        >
          <PartyPopper className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">Ver boas-vindas da temporada</span>
            <span className="block text-xs text-muted-foreground">Aparece uma vez por pessoa, depois da atualização, quando a temporada começa.</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => void showAgain()}
          disabled={busy !== null || !on}
          className="flex w-full items-center gap-3 rounded-xl px-1 py-2.5 text-left transition hover:bg-white/[0.03] disabled:opacity-40"
        >
          {busy === "again" ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-300" /> : <RotateCcw className="h-4 w-4 shrink-0 text-amber-300" />}
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">Mostrar de novo para todos</span>
            <span className="block text-xs text-muted-foreground">Quem já instalou a v{current} vê a tela outra vez.</span>
          </span>
        </button>
      </div>

      {msg && <p role="status" className="text-xs text-muted-foreground">{msg}</p>}
    </section>
  );
}

// Faixa de status do admin: o estado do app num relance, sem abrir painel.
// Cada cartão abre o painel correspondente. O cartão de saúde avisa quando
// falta no banco alguma tabela que o código já usa (migration não aplicada).
import { useEffect, useState } from "react";
import { areaLabel, isActive as isMaintActive } from "@/lib/maintenance";
import { AlertTriangle, CheckCircle2, GraduationCap, Loader2, Package, Wrench, Zap } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";
import { useAppSettings } from "@/lib/app-settings";
import { adminFetchAreaMaintenanceFn } from "@/lib/admin.functions";

export type StatusPanelLink = "maintenance" | "lightning" | "exam" | "bundles";

/** Tabelas que o código já usa e que chegam por migration. */
const REQUIRED_TABLES: Array<{ table: string; migration: string; what: string }> = [
  { table: "arlys_ledger", migration: "20261207180000_arlys_ledger.sql", what: "histórico de Arlys no servidor" },
  { table: "shop_gifts", migration: "20261207120000_shop_gifts.sql", what: "presentes da loja" },
];

type Health = { missing: typeof REQUIRED_TABLES } | null;

async function checkHealth(): Promise<Health> {
  const missing: typeof REQUIRED_TABLES = [];
  for (const t of REQUIRED_TABLES) {
    // Sem "head": numa requisição HEAD o erro de tabela inexistente vem vazio.
    const { error, status } = await supabase.from(t.table as never).select("*").limit(1);
    if (error && (error.code === "PGRST205" || status === 404 || /schema cache|does not exist/i.test(error.message))) {
      missing.push(t);
    }
  }
  return { missing };
}

const LIGHTNING_LABEL: Record<string, string> = { auto: "Diário", open: "Liberado", closed: "Fechado" };

export function AdminStatusStrip({ onOpen }: { onOpen: (key: StatusPanelLink) => void }) {
  const settings = useAppSettings();
  const fetchMaintenance = useServerFn(adminFetchAreaMaintenanceFn);
  const [blocked, setBlocked] = useState<string[] | null | "erro">(null);
  const [bundles, setBundles] = useState<string[] | null>(null);
  const [health, setHealth] = useState<Health>(null);
  const [showHealth, setShowHealth] = useState(false);

  useEffect(() => {
    fetchMaintenance()
      .then((rows) => setBlocked(rows.filter((r) => isMaintActive(r)).map((r) => areaLabel(r.area_key))))
      .catch(() => setBlocked("erro"));
    supabase
      .from("shop_items")
      .select("name")
      .eq("kind", "bundle")
      .eq("active", true)
      .then(({ data }) => setBundles((data ?? []).map((r) => (r as { name: string }).name)));
    void checkHealth().then(setHealth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lightningMode = settings.lightning?.mode ?? "auto";
  const missing = health?.missing ?? [];

  return (
    <div className="mb-5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Tile
          icon={Wrench}
          label="Manutenção"
          value={blocked === null ? "…" : blocked === "erro" ? "Indisponível" : blocked.length === 0 ? "Tudo no ar" : `${blocked.length} área${blocked.length > 1 ? "s" : ""} bloqueada${blocked.length > 1 ? "s" : ""}`}
          tone={blocked === null || blocked === "erro" ? "neutral" : blocked.length > 0 ? "warn" : "ok"}
          title={Array.isArray(blocked) && blocked.length ? `Bloqueado: ${blocked.join(", ")}` : blocked === "erro" ? "Não foi possível consultar agora." : undefined}
          onClick={() => onOpen("maintenance")}
        />
        <Tile
          icon={Zap}
          label="Relâmpago"
          value={LIGHTNING_LABEL[lightningMode] ?? lightningMode}
          tone={lightningMode === "closed" ? "warn" : lightningMode === "open" ? "info" : "neutral"}
          onClick={() => onOpen("lightning")}
        />
        <Tile
          icon={GraduationCap}
          label="Prova mensal"
          value={settings.exam_visible ? "Visível" : "Oculta"}
          tone={settings.exam_visible ? "ok" : "neutral"}
          onClick={() => onOpen("exam")}
        />
        <Tile
          icon={Package}
          label="Bundles na loja"
          value={bundles === null ? "…" : bundles.length === 0 ? "Nenhum ativo" : `${bundles.length} ativo${bundles.length > 1 ? "s" : ""}`}
          tone={bundles && bundles.length === 0 ? "warn" : "neutral"}
          title={bundles?.join(" · ")}
          onClick={() => onOpen("bundles")}
        />
        <Tile
          icon={health === null ? Loader2 : missing.length ? AlertTriangle : CheckCircle2}
          spin={health === null}
          label="Banco de dados"
          value={health === null ? "Verificando…" : missing.length ? `${missing.length} pendente${missing.length > 1 ? "s" : ""}` : "Tudo certo"}
          tone={health === null ? "neutral" : missing.length ? "danger" : "ok"}
          onClick={() => setShowHealth((v) => !v)}
          className="col-span-2 sm:col-span-1"
        />
      </div>
      {showHealth && health && (
        <div
          className={`mt-2 rounded-2xl border p-3 text-[12.5px] ${
            missing.length ? "border-rose-400/30 bg-rose-500/[0.07]" : "border-emerald-400/25 bg-emerald-500/[0.06]"
          }`}
        >
          {missing.length === 0 ? (
            <p className="text-emerald-200">Todas as tabelas que o app usa existem no banco.</p>
          ) : (
            <>
              <p className="font-semibold text-rose-200">Faltam tabelas no banco — peça para o Lovable aplicar as migrations:</p>
              <ul className="mt-1.5 space-y-1 text-foreground/80">
                {missing.map((m) => (
                  <li key={m.table}>
                    <code className="rounded bg-black/30 px-1.5 py-0.5 text-[11.5px]">{m.migration}</code> — {m.what}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const TONES = {
  ok: { dot: "bg-emerald-400", text: "text-emerald-200" },
  info: { dot: "bg-sky-400", text: "text-sky-200" },
  warn: { dot: "bg-amber-400", text: "text-amber-200" },
  danger: { dot: "bg-rose-400", text: "text-rose-200" },
  neutral: { dot: "bg-foreground/30", text: "text-foreground" },
} as const;

function Tile({
  icon: Icon,
  label,
  value,
  tone,
  onClick,
  title,
  spin,
  className = "",
}: {
  icon: typeof Wrench;
  label: string;
  value: string;
  tone: keyof typeof TONES;
  onClick: () => void;
  title?: string;
  spin?: boolean;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`flex min-w-0 flex-col gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3 text-left transition hover:border-white/15 hover:bg-white/[0.05] ${className}`}
    >
      <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-foreground/50">
        <Icon className={`h-3.5 w-3.5 ${spin ? "animate-spin" : ""}`} />
        {label}
      </span>
      <span className={`flex items-center gap-1.5 truncate text-[13px] font-semibold ${t.text}`}>
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.dot}`} />
        <span className="truncate">{value}</span>
      </span>
    </button>
  );
}

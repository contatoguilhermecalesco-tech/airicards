// Lógica pura da Carteira: categorias das movimentações, junção das fontes
// do extrato e resumos (semana / mês). Sem dependências de React ou Supabase.

export type LedgerRow = {
  key: string;
  at: number;
  amount: number;
  reason: string;
  /** Saldo logo após a movimentação; NaN quando desconhecido. */
  balance: number;
};

export type LedgerCategory =
  | "shop"
  | "gift"
  | "duel"
  | "streak"
  | "lightning"
  | "missions"
  | "rank"
  | "exam"
  | "forge"
  | "enemies"
  | "admin"
  | "other";

export const CATEGORY_META: Record<
  LedgerCategory,
  { label: string; color: string; to: string | null }
> = {
  shop: { label: "Loja", color: "#a78bfa", to: "/shop" },
  gift: { label: "Presentes", color: "#f472b6", to: "/shop" },
  duel: { label: "Duelos", color: "#f87171", to: "/social" },
  streak: { label: "Streak", color: "#fb923c", to: "/streak" },
  lightning: { label: "Desafio Relâmpago", color: "#facc15", to: "/" },
  missions: { label: "Desafios diários", color: "#34d399", to: "/desafios" },
  rank: { label: "Rank", color: "#fbbf24", to: "/rank" },
  exam: { label: "Prova mensal", color: "#60a5fa", to: "/exam" },
  forge: { label: "Forja", color: "#d8b4fe", to: "/forja" },
  enemies: { label: "Inimigas", color: "#fb7185", to: "/enemies" },
  admin: { label: "Ajustes", color: "#94a3b8", to: null },
  other: { label: "Outros", color: "#9ca3af", to: null },
};

/** Nome amigável para motivos gravados com chaves internas. */
export function reasonLabel(reason: string): string {
  if (!reason) return "Movimentação";
  if (reason === "season.reward") return "Recompensa da temporada";
  if (reason === "shard.dissolve") return "Fragmentos dissolvidos";
  if (reason.startsWith("mission.")) return "Missão contra inimigas";
  return reason;
}

export function categoryOf(reason: string): LedgerCategory {
  const r = reason.toLowerCase();
  if (r.startsWith("loja") || r.startsWith("deck")) return "shop";
  if (r.startsWith("presente")) return "gift";
  if (r.startsWith("ajuste") || r.startsWith("reembolso")) return "admin";
  if (r.includes("duelo") || r.includes("aposta") || r.includes("carta secreta")) return "duel";
  if (r.includes("streak")) return "streak";
  if (r.includes("relâmpago")) return "lightning";
  if (r.includes("desafio") || r.includes("baú") || r.includes("provação")) return "missions";
  if (r.startsWith("mission.") || r.includes("inimig")) return "enemies";
  if (r.includes("rank") || r.includes("tier") || r.includes("divisão") || r.includes("temporada") || r === "season.reward")
    return "rank";
  if (r.includes("prova")) return "exam";
  if (r.includes("forja") || r.includes("fragment") || r.startsWith("shard")) return "forge";
  return "other";
}

const SAME_WINDOW_MS = 15_000;

/**
 * Junta o extrato do banco com a cópia local (entradas que ainda não subiram
 * ou de antes da tabela existir) e com compras antigas da loja, sem repetir.
 */
export function mergeLedger(remote: LedgerRow[], local: LedgerRow[], older: LedgerRow[]): LedgerRow[] {
  const sameAs = (a: LedgerRow, b: LedgerRow) =>
    a.amount === b.amount && a.reason === b.reason && Math.abs(a.at - b.at) < SAME_WINDOW_MS;
  /** Acrescenta `extra` sem repetir: cada linha de `base` cobre no máximo uma. */
  const addMissing = (base: LedgerRow[], extra: LedgerRow[]) => {
    const used = new Set<number>();
    const added: LedgerRow[] = [];
    for (const e of extra) {
      const i = base.findIndex((b, idx) => !used.has(idx) && sameAs(b, e));
      if (i >= 0) used.add(i);
      else added.push(e);
    }
    return [...base, ...added];
  };
  const recent = addMissing(remote, local);
  const oldest = recent.length ? Math.min(...recent.map((r) => r.at)) : Infinity;
  const out = addMissing(
    recent,
    older.filter((o) => o.at < oldest),
  );
  return out.sort((a, b) => b.at - a.at);
}

export type PeriodSummary = {
  gained: number;
  spent: number;
  /** Ganhos por categoria, do maior para o menor. */
  sources: Array<{ category: LedgerCategory; amount: number; share: number }>;
};

export function summarize(rows: LedgerRow[], from: number, to = Infinity): PeriodSummary {
  let gained = 0;
  let spent = 0;
  const by = new Map<LedgerCategory, number>();
  for (const r of rows) {
    if (r.at < from || r.at >= to) continue;
    if (r.amount > 0) {
      gained += r.amount;
      const c = categoryOf(r.reason);
      by.set(c, (by.get(c) ?? 0) + r.amount);
    } else spent += -r.amount;
  }
  const sources = [...by.entries()]
    .map(([category, amount]) => ({ category, amount, share: gained ? amount / gained : 0 }))
    .sort((a, b) => b.amount - a.amount);
  return { gained, spent, sources };
}

/** Início do mês de `d` e do mês anterior, em ms. */
export function monthBounds(d = new Date()): { thisMonth: number; lastMonth: number } {
  const thisMonth = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const lastMonth = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime();
  return { thisMonth, lastMonth };
}

/** Variação percentual arredondada; null quando não há base de comparação. */
export function percentChange(now: number, before: number): number | null {
  if (before <= 0) return null;
  return Math.round(((now - before) / before) * 100);
}

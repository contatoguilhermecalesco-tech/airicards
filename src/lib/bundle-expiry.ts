// Prazo dos bundles na loja.
// Regra da casa: um bundle fica 14 dias na vitrine (rotação quinzenal), a não
// ser que o Admin escolha outro prazo (7/30 dias, uma data, até o Natal) ou
// deixe sem prazo. Guardado em shop_items.payload.expires_at (data ISO).
// Depois do prazo o bundle some da loja e não pode mais ser comprado; quem já
// comprou continua com os itens.

/** Quantos dias um bundle novo fica na loja, por padrão. */
export const BUNDLE_DEFAULT_DAYS = 14;

const DAY = 86_400_000;

/** Momento em que o bundle sai da loja (ms), ou null se não tem prazo. */
export function bundleExpiresAt(payload: unknown): number | null {
  const raw = (payload as { expires_at?: unknown } | null)?.expires_at;
  if (typeof raw !== "string" || !raw) return null;
  const t = Date.parse(raw);
  return Number.isFinite(t) ? t : null;
}

export function isBundleExpired(payload: unknown, now = Date.now()): boolean {
  const t = bundleExpiresAt(payload);
  return t !== null && t <= now;
}

/** Fim do dia de Natal (25/12, 23:59:59, horário de Brasília) do ano dado. */
export function christmasDeadline(year: number): Date {
  return new Date(`${year}-12-25T23:59:59-03:00`);
}

/** Próximo Natal ainda por vir (se já passou, o do ano seguinte). */
export function nextChristmas(now = new Date()): Date {
  const thisYear = christmasDeadline(now.getFullYear());
  return thisYear.getTime() > now.getTime() ? thisYear : christmasDeadline(now.getFullYear() + 1);
}

/** Prazo terminando no fim do dia, daqui a N dias (horário local). */
export function deadlineInDays(days: number, now = new Date()): Date {
  const d = new Date(now.getTime() + days * DAY);
  d.setHours(23, 59, 59, 0);
  return d;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Texto do cronômetro: "13d 04h" com mais de um dia, "05:12:33" no último dia.
 */
export function formatCountdown(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const totalS = Math.floor(ms / 1000);
  const d = Math.floor(totalS / 86400);
  const h = Math.floor((totalS % 86400) / 3600);
  const m = Math.floor((totalS % 3600) / 60);
  const s = totalS % 60;
  if (d >= 1) return `${d}d ${pad(h)}h`;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

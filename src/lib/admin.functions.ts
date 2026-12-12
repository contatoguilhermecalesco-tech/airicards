// Server functions para operações de admin.
// Cada função exige sessão autenticada, valida `is_admin()` no banco e só então
// carrega `supabaseAdmin` (service role) para escrever em wallets ou duelos de
// OUTROS perfis (o que a RLS bloqueia para o cliente normal).
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { logAdminLedger } from "@/lib/admin-ledger";

async function assertAdmin(supabaseClient: unknown) {
  const client = supabaseClient as {
    rpc: (
      name: string,
      args?: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: unknown }>;
  };
  const { data, error } = await client.rpc("is_admin");
  if (error || data !== true) {
    throw new Error("Forbidden: caller is not admin");
  }
}

export type WalletRow = { profile_id: string; crystals: number };

export const adminFetchWalletsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WalletRow[]> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data, error } = await supabaseAdmin
      .from("wallets")
      .select("profile_id, crystals");
    if (error) throw error;
    return (data ?? []) as WalletRow[];
  });

const grantSchema = z.object({
  profileId: z.string().min(1).max(64),
  delta: z.number().int().gte(-1_000_000).lte(1_000_000),
});

export const adminGrantArlysFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => grantSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ crystals: number }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data: existing } = await supabaseAdmin
      .from("wallets")
      .select("crystals")
      .eq("profile_id", data.profileId)
      .maybeSingle();
    let current = 0;
    if (!existing) {
      await supabaseAdmin.from("wallets").insert({
        profile_id: data.profileId,
        crystals: 0,
        inventory: { cosmetics: [], powerups: {} },
      });
    } else {
      current = (existing as { crystals: number }).crystals ?? 0;
    }
    const next = Math.max(0, current + Math.floor(data.delta));
    await supabaseAdmin
      .from("wallets")
      .update({ crystals: next })
      .eq("profile_id", data.profileId);
    await logAdminLedger(supabaseAdmin, data.profileId, next - current, next);
    return { crystals: next };
  });

const setSchema = z.object({
  profileId: z.string().min(1).max(64),
  amount: z.number().int().gte(0).lte(10_000_000),
});

export const adminSetArlysFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => setSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ crystals: number }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data: existing } = await supabaseAdmin
      .from("wallets")
      .select("crystals")
      .eq("profile_id", data.profileId)
      .maybeSingle();
    if (!existing) {
      await supabaseAdmin.from("wallets").insert({
        profile_id: data.profileId,
        crystals: 0,
        inventory: { cosmetics: [], powerups: {} },
      });
    }
    const before = (existing as { crystals: number } | null)?.crystals ?? 0;
    const next = Math.max(0, Math.floor(data.amount));
    await supabaseAdmin
      .from("wallets")
      .update({ crystals: next })
      .eq("profile_id", data.profileId);
    await logAdminLedger(supabaseAdmin, data.profileId, next - before, next);
    return { crystals: next };
  });

export type AdminDuelRawRow = {
  id: string;
  week_key: string;
  deck_name: string;
  created_by: string;
  /** null em duelos anteriores ao 1v1 com escolha de rival */
  opponent?: string | null;
  status: string;
  winner: string | null;
  forfeit_by: string | null;
  expires_at: string;
  created_at: string;
  completed_at: string | null;
};

export const adminFetchActiveDuelsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AdminDuelRawRow[]> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data, error } = await supabaseAdmin
      .from("duels")
      // "*" para funcionar com ou sem a coluna `opponent`.
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as AdminDuelRawRow[];
  });

const forceEndSchema = z.object({
  duelId: z.string().uuid(),
  winner: z.string().min(1).max(64).nullable(),
  forfeitBy: z.string().min(1).max(64).nullable().optional(),
});

export const adminForceEndDuelFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => forceEndSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { error } = await supabaseAdmin
      .from("duels")
      .update({
        status: "completed",
        winner: data.winner,
        forfeit_by: data.forfeitBy ?? null,
        completed_at: new Date().toISOString(),
      })
      .eq("id", data.duelId);
    if (error) throw error;
    return { ok: true as const };
  });

const setPinSchema = z.object({
  profileId: z.string().min(1).max(64),
  newPin: z.string().regex(/^\d{4,8}$/),
});

export const adminSetPinFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => setPinSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    await assertAdmin(context.supabase);
    // O RPC set_profile_pin é SECURITY DEFINER e já valida admin/dono.
    const client = context.supabase as unknown as {
      rpc: (
        name: string,
        args?: Record<string, unknown>,
      ) => Promise<{ data: unknown; error: unknown }>;
    };
    const { error } = await client.rpc("set_profile_pin", {
      _profile_id: data.profileId,
      _new_pin: data.newPin,
    });
    if (error) throw error;
    return { ok: true as const };
  });

const unlinkSchema = z.object({
  profileId: z.string().min(1).max(64),
});

export const adminUnlinkProfileFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => unlinkSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { error } = await supabaseAdmin
      .from("app_profiles")
      .update({ auth_user_id: null, pin_hash: null })
      .eq("id", data.profileId);
    if (error) throw error;
    return { ok: true as const };
  });

const resetSchema = z.object({ profileId: z.string().min(1).max(64) });

export const adminResetHomeSessionsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => resetSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const today = new Date().toISOString().slice(0, 10);
    const { error } = await supabaseAdmin
      .from("profile_data")
      .update({
        home_sessions: { day: today, count: 0, reviewed: 0 },
        updated_at: new Date().toISOString(),
      })
      .eq("profile_id", data.profileId);
    if (error) throw error;
    return { ok: true as const };
  });

export const adminResetExamsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => resetSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { error } = await supabaseAdmin
      .from("profile_data")
      .update({
        exams: { history: [], nextEligibleAt: null },
        updated_at: new Date().toISOString(),
      })
      .eq("profile_id", data.profileId);
    if (error) throw error;
    return { ok: true as const };
  });

export type ProfileSessionRow = {
  profile_id: string;
  home_sessions: {
    day?: string;
    count?: number;
    reviewed?: number;
  } | null;
};

export const adminFetchAllProfileSessionsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ProfileSessionRow[]> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data, error } = await supabaseAdmin
      .from("profile_data")
      .select("profile_id, home_sessions");
    if (error) throw error;
    return (data ?? []) as ProfileSessionRow[];
  });

// ---------- Backup / Import (decks + cartas) --------------------------------

const backupExportSchema = z.object({ profileId: z.string().min(1).max(64) });

type JsonPrimitive = string | number | boolean | null;
type JsonValue = JsonPrimitive | JsonValue[] | { [k: string]: JsonValue };
type BackupState = { decks: JsonValue[]; cards: JsonValue[] };

export type ProfileBackup = {
  version: 1;
  exportedAt: string;
  profileId: string;
  data: BackupState;
};

export const adminExportProfileDataFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => backupExportSchema.parse(input))
  .handler(async ({ data, context }): Promise<ProfileBackup> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data: row, error } = await supabaseAdmin
      .from("profile_data")
      .select("data")
      .eq("profile_id", data.profileId)
      .maybeSingle();
    if (error) throw error;
    const raw = row?.data as unknown;
    const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const decks = Array.isArray(rec.decks) ? (rec.decks as JsonValue[]) : [];
    const cards = Array.isArray(rec.cards) ? (rec.cards as JsonValue[]) : [];
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      profileId: data.profileId,
      data: { decks, cards },
    };
  });

const backupImportSchema = z.object({
  profileId: z.string().min(1).max(64),
  // Aceita tanto o formato de export (com wrapper) quanto o payload puro.
  payload: z.unknown(),
  // Estratégia: "merge" mescla decks/cartas por id, "replace" sobrescreve.
  strategy: z.enum(["merge", "replace"]),
});

type FlashState = {
  decks: Array<{ id: string; [k: string]: unknown }>;
  cards: Array<{ id: string; [k: string]: unknown }>;
};

function coercePayload(payload: unknown): FlashState {
  const pRec = payload as Record<string, unknown> | null;
  const inner =
    pRec && typeof pRec === "object" && "data" in pRec
      ? (pRec.data as unknown)
      : payload;
  const rec = (inner ?? {}) as Record<string, unknown>;
  const decks = Array.isArray(rec.decks) ? (rec.decks as FlashState["decks"]) : [];
  const cards = Array.isArray(rec.cards) ? (rec.cards as FlashState["cards"]) : [];
  return { decks, cards };
}

export const adminImportProfileDataFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => backupImportSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ decks: number; cards: number }> => {
    await assertAdmin(context.supabase);
    const incoming = coercePayload(data.payload);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );

    let nextState: FlashState = incoming;
    if (data.strategy === "merge") {
      const { data: existing } = await supabaseAdmin
        .from("profile_data")
        .select("data")
        .eq("profile_id", data.profileId)
        .maybeSingle();
      const current = coercePayload(existing?.data ?? null);
      const deckMap = new Map(current.decks.map((d) => [d.id, d]));
      for (const d of incoming.decks) deckMap.set(d.id, d);
      const cardMap = new Map(current.cards.map((c) => [c.id, c]));
      for (const c of incoming.cards) cardMap.set(c.id, c);
      nextState = {
        decks: Array.from(deckMap.values()),
        cards: Array.from(cardMap.values()),
      };
    }

    const { error } = await supabaseAdmin.from("profile_data").upsert(
      {
        profile_id: data.profileId,
        data: nextState as never,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "profile_id" },
    );
    if (error) throw error;
    return { decks: nextState.decks.length, cards: nextState.cards.length };
  });

// ---------- Streak (edição manual de sequência diária) ----------------------

export type StreakRow = {
  profile_id: string;
  current: number;
  longest: number;
  lastDay: string;
  startedOn: string | null;
};

export const adminFetchStreaksFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StreakRow[]> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data, error } = await supabaseAdmin
      .from("profile_data")
      .select("profile_id, home_sessions");
    if (error) throw error;
    const rows = (data ?? []) as Array<{
      profile_id: string;
      home_sessions: {
        streak?: {
          current?: number;
          longest?: number;
          lastDay?: string;
          startedOn?: string;
        };
      } | null;
    }>;
    return rows.map((r) => {
      const s = r.home_sessions?.streak ?? {};
      return {
        profile_id: r.profile_id,
        current: Math.max(0, Math.floor(s.current ?? 0)),
        longest: Math.max(0, Math.floor(s.longest ?? 0)),
        lastDay: s.lastDay ?? "",
        startedOn: s.startedOn ?? null,
      };
    });
  });

const dayKeySchema = z.string().regex(/^\d{4}-\d{1,2}-\d{1,2}$/);

const setStreakSchema = z.object({
  profileId: z.string().min(1).max(64),
  current: z.number().int().gte(0).lte(100_000),
  longest: z.number().int().gte(0).lte(100_000).optional(),
  /**
   * Datas locais do aparelho do admin (fuso do usuário, não o UTC do
   * servidor — depois das 21h no Brasil o servidor já está no dia seguinte).
   */
  today: dayKeySchema,
  yesterday: dayKeySchema,
  /**
   * - "continue": último estudo = ontem → chama ativa esperando o estudo de
   *   hoje, que sobe a sequência normalmente (7 → 8).
   * - "done": último estudo = hoje, com o dia marcado no histórico.
   */
  mode: z.enum(["continue", "done"]).default("continue"),
});

export type AdminStreakValue = {
  current: number;
  longest: number;
  lastDay: string;
  startedOn?: string;
  history: Record<string, "done">;
  milestonesReached: number[];
};

function shiftDayKey(key: string, deltaDays: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${dt.getUTCMonth() + 1}-${dt.getUTCDate()}`;
}

export const adminSetStreakFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => setStreakSchema.parse(input))
  .handler(async ({ data, context }): Promise<StreakRow & { streak: AdminStreakValue }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data: row } = await supabaseAdmin
      .from("profile_data")
      .select("home_sessions")
      .eq("profile_id", data.profileId)
      .maybeSingle();
    const home = (row?.home_sessions ?? {}) as Record<string, unknown>;
    const prevStreak = (home.streak ?? {}) as Record<string, unknown>;
    const current = Math.max(0, Math.floor(data.current));
    const longest = Math.max(
      current,
      Math.floor(data.longest ?? (prevStreak.longest as number) ?? 0),
    );
    const lastDay = current > 0 ? (data.mode === "done" ? data.today : data.yesterday) : "";
    // Início coerente com o tamanho da sequência, contado a partir do último dia.
    const startedOn = current > 0 ? shiftDayKey(lastDay, -(current - 1)) : null;
    const history = { ...((prevStreak.history as Record<string, "done">) ?? {}) };
    if (current > 0 && data.mode === "done") history[data.today] = "done";
    const nextStreak: AdminStreakValue = {
      current,
      longest,
      lastDay,
      startedOn: startedOn ?? undefined,
      history,
      milestonesReached: (prevStreak.milestonesReached as number[]) ?? [],
    };
    const prevPunish = (home.punishments as Record<string, unknown>) ?? {};
    const nextHome = {
      ...home,
      day: (home.day as string) ?? data.today,
      count: (home.count as number) ?? 0,
      reviewed: (home.reviewed as number) ?? 0,
      streak: nextStreak,
      // A quebra antiga (lastDay anterior) foi resolvida pelo admin: marca como
      // já tratada para não cobrar LP por ela. Se o novo lastDay quebrar no
      // futuro, a punição volta a valer normalmente.
      punishments: {
        ...prevPunish,
        streakBrokenAppliedFor:
          (prevStreak.lastDay as string) ||
          (prevPunish.streakBrokenAppliedFor as string) ||
          undefined,
      },
    };
    const { error } = await supabaseAdmin
      .from("profile_data")
      .upsert(
        {
          profile_id: data.profileId,
          home_sessions: nextHome as never,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "profile_id" },
      );
    if (error) throw error;
    return {
      profile_id: data.profileId,
      current,
      longest,
      lastDay,
      startedOn,
      streak: nextStreak,
    };
  });

export type AppAreaMaintenanceRow = {
  area_key: string;
  enabled: boolean;
  message: string;
  expected_return_at: string | null;
  internal_note: string | null;
  updated_by: string | null;
  updated_at: string;
  /** Também bloqueia o Admin (padrão: Admin entra para testar). */
  block_admins?: boolean;
  /** Libera sozinha ao passar a previsão de retorno. */
  auto_release?: boolean;
};

export const adminFetchAreaMaintenanceFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<AppAreaMaintenanceRow[]> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("app_area_maintenance")
      .select("*")
      .order("area_key");
    if (error) throw error;
    return (data ?? []) as AppAreaMaintenanceRow[];
  });

const MAINTENANCE_AREA_KEYS = [
  "all",
  "social","review","library","study","duels","challenges","rank","achievements",
  "shop","inventory","enemies","news","profile","forge","settings",
  "streak","exam","wallet","marketplace","notifications",
] as const;

const areaMaintenanceSchema = z.object({
  areaKey: z.enum(MAINTENANCE_AREA_KEYS),
  enabled: z.boolean(),
  message: z.string().trim().min(1).max(500),
  expectedReturnAt: z.string().datetime().nullable(),
  internalNote: z.string().max(1000).nullable(),
  blockAdmins: z.boolean().optional(),
  autoRelease: z.boolean().optional(),
});

export const adminSetAreaMaintenanceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => areaMaintenanceSchema.parse(input))
  .handler(async ({ data, context }): Promise<AppAreaMaintenanceRow> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const base = {
      area_key: data.areaKey,
      enabled: data.enabled,
      message: data.message,
      expected_return_at: data.expectedReturnAt,
      internal_note: data.internalNote,
      updated_by: "admin",
      updated_at: new Date().toISOString(),
    };
    const extra = {
      block_admins: data.blockAdmins ?? false,
      auto_release: data.autoRelease ?? true,
    };
    let { data: row, error } = await supabaseAdmin
      .from("app_area_maintenance")
      .upsert({ ...base, ...extra }, { onConflict: "area_key" })
      .select("*")
      .single();
    // Banco ainda sem as colunas novas (migration manutencao_v2 não aplicada): salva o básico.
    if (error && (error.code === "42703" || error.code === "PGRST204")) {
      console.warn("[Maintenance] block_admins/auto_release ausentes; salvando sem elas.");
      ({ data: row, error } = await supabaseAdmin
        .from("app_area_maintenance")
        .upsert(base, { onConflict: "area_key" })
        .select("*")
        .single());
    }
    if (error) {
      console.error("[Maintenance] Failed to save area setting", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      if (error.code === "42P01" || error.code === "PGRST205") {
        throw new Error("A tabela de manutenção não existe no Supabase. Execute a migration 20261031020000_app_area_maintenance.sql no SQL Editor.");
      }
      if (error.code === "23514") {
        throw new Error("Esta área ainda não existe no banco. Aplique a migration 20261212120000_manutencao_v2.sql.");
      }
      if (error.code === "42501") {
        throw new Error("O Supabase bloqueou a gravação por permissão. Verifique a chave SUPABASE_SERVICE_ROLE_KEY no ambiente do servidor.");
      }
      throw new Error(`Falha ao salvar manutenção (${error.code ?? "sem código"}): ${error.message}`);
    }
    return row as AppAreaMaintenanceRow;
  });


// ---------- Notificações administrativas ----------------------------------

const adminNotificationSchema = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(2000),
  tag_id: z.string().uuid().nullable(),
  icon: z.string().max(64).nullable().optional(),
  action_label: z.string().max(80).nullable().optional(),
  action_route: z.string().max(500).nullable().optional(),
});

export const adminCreateNotificationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => adminNotificationSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { data: notification, error } = await supabaseAdmin
      .from("notifications")
      .insert({
        title: data.title,
        body: data.body,
        tag_id: data.tag_id,
        icon: data.icon ?? null,
        action_label: data.action_label?.trim() || null,
        action_route: data.action_route?.trim() || null,
      })
      .select("*")
      .single();
    if (error) throw error;
    return notification;
  });

const adminDeleteNotificationSchema = z.object({
  id: z.string().uuid(),
});

export const adminDeleteNotificationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => adminDeleteNotificationSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import(
      "@/integrations/supabase/client.server"
    );
    const { error } = await supabaseAdmin
      .from("notifications")
      .delete()
      .eq("id", data.id);
    if (error) throw error;
    return { ok: true as const };
  });

const TIER_VALUES = [
  "iron", "bronze", "silver", "gold", "platinum", "emerald", "diamond", "master", "grandmaster", "challenger",
] as const;

const setRankSchema = z.object({
  profileId: z.string().min(1).max(64),
  tier: z.enum(TIER_VALUES),
  division: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.null()]),
  lp: z.number().int().gte(0).lte(99_999),
  label: z.string().min(1).max(60),
});

/** Admin: define manualmente o elo (tier/divisão/LP) de qualquer perfil. */
export const adminSetRankFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => setRankSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ ok: true }> => {
    await assertAdmin(context.supabase);
    const { buildAdminRank } = await import("@/lib/rank-override");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing, error: readError } = await supabaseAdmin
      .from("profile_data")
      .select("rank")
      .eq("profile_id", data.profileId)
      .maybeSingle();
    if (readError) throw readError;
    const current = (existing as { rank?: unknown } | null)?.rank;
    const next = buildAdminRank(
      current && typeof current === "object" ? (current as never) : null,
      { tier: data.tier, division: data.division, lp: data.lp },
      data.label,
    );
    const { error } = await supabaseAdmin
      .from("profile_data")
      .upsert(
        { profile_id: data.profileId, rank: next as never, updated_at: new Date().toISOString() } as never,
        { onConflict: "profile_id" },
      );
    if (error) throw error;
    return { ok: true };
  });

// ---------- Cosméticos de um perfil (ficha do jogador) ----------
const cosmeticsEditSchema = z.object({
  profileId: z.string().min(1).max(64),
  add: z.array(z.string().min(1).max(160)).max(200).default([]),
  remove: z.array(z.string().min(1).max(160)).max(200).default([]),
});

/**
 * Dá ou tira cosméticos da carteira de um perfil. Remover também desequipa.
 * Grava só se a carteira não mudou no meio (updated_at), tentando de novo
 * algumas vezes — assim não apaga o que o app do jogador acabou de salvar.
 */
export const adminEditCosmeticsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => cosmeticsEditSchema.parse(input))
  .handler(async ({ data, context }): Promise<{ cosmetics: string[] }> => {
    await assertAdmin(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (let attempt = 0; attempt < 4; attempt++) {
      const { data: row, error } = await supabaseAdmin
        .from("wallets")
        .select("inventory, updated_at")
        .eq("profile_id", data.profileId)
        .maybeSingle();
      if (error) throw error;
      if (!row) throw new Error("Esse perfil ainda não tem carteira.");
      const inv = ((row as { inventory: Record<string, unknown> | null }).inventory ?? {}) as {
        cosmetics?: string[];
        equipped?: Record<string, string>;
        [k: string]: unknown;
      };
      const removeSet = new Set(data.remove);
      const cosmetics = [
        ...(inv.cosmetics ?? []).filter((k) => !removeSet.has(k)),
        ...data.add.filter((k) => !(inv.cosmetics ?? []).includes(k)),
      ];
      const equipped = Object.fromEntries(
        Object.entries(inv.equipped ?? {}).filter(([, k]) => !removeSet.has(k)),
      );
      const { data: saved, error: upErr } = await supabaseAdmin
        .from("wallets")
        .update({ inventory: { ...inv, cosmetics, equipped } as never })
        .eq("profile_id", data.profileId)
        .eq("updated_at", (row as { updated_at: string }).updated_at)
        .select("profile_id");
      if (upErr) throw upErr;
      if (saved && saved.length > 0) return { cosmetics };
    }
    throw new Error("A carteira mudou várias vezes seguidas. Tente de novo.");
  });

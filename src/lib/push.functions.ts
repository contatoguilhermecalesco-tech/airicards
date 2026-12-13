import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { VAPID_PUBLIC_KEY } from "./push-config";

const Input = z.object({
  to: z.array(z.enum(["guilherme", "arlayne", "vitor"])).min(1).max(3),
  title: z.string().min(1).max(120),
  body: z.string().max(400).default(""),
  url: z.string().startsWith("/").max(200).default("/"),
  badge: z.number().int().min(0).max(999).optional(),
  /** Push automático: respeita o liga/desliga do admin (notification_automations). */
  kind: z.enum(["poke_push", "study_call_push", "player_gift_push"]).optional(),
});

/** Sends a phone notification to the given profiles. Caller must be signed in. */
export const sendPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    if (!privateKey) return { sent: 0, devices: 0, failed: 0, reason: "no_key" as const };
    const { buildPushPayload } = await import("@block65/webcrypto-web-push");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let recipients: string[] = data.to;
    if (data.kind) {
      // "Chamar pra estudar" segue o mesmo liga/desliga das cutucadas no admin.
      const automationKey = data.kind === "study_call_push" ? "poke_push" : data.kind;
      const { data: row, error } = await (supabaseAdmin as any)
        .from("notification_automations")
        .select("enabled")
        .eq("key", automationKey)
        .maybeSingle();
      // Sem a tabela (migração não aplicada) segue ligado, como antes.
      if (!error && row && row.enabled === false) return { sent: 0, devices: 0, failed: 0, disabled: true, reason: "disabled" as const };

      // Configurações de quem recebe: avisos por tipo + privacidade.
      const { data: prefRows, error: prefErr } = await (supabaseAdmin as any)
        .from("user_prefs")
        .select("profile_id, prefs")
        .in("profile_id", data.to);
      if (!prefErr && prefRows) {
        const wants = (prefs: any): boolean => {
          const alerts = prefs?.alerts ?? {};
          const privacy = prefs?.privacy ?? {};
          if (data.kind === "poke_push") return alerts.poke !== false && privacy.acceptPokes !== false;
          if (data.kind === "study_call_push") return alerts.studyCall !== false && privacy.acceptStudyCalls !== false;
          if (data.kind === "player_gift_push") return alerts.gifts !== false;
          return true;
        };
        const blocked = new Set(
          (prefRows as Array<{ profile_id: string; prefs: unknown }>)
            .filter((r) => !wants(r.prefs))
            .map((r) => r.profile_id),
        );
        recipients = recipients.filter((id) => !blocked.has(id));
        if (!recipients.length) return { sent: 0, devices: 0, failed: 0, reason: "muted" as const };
      }
    }
    const { data: subs } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .in("profile_id", recipients);
    const vapid = { subject: "https://airicards.lovable.app", publicKey: VAPID_PUBLIC_KEY, privateKey };
    const payload = JSON.stringify({ title: data.title, body: data.body, url: data.url, badge: data.badge });
    if (!subs?.length) return { sent: 0, devices: 0, failed: 0, reason: "no_devices" as const };
    let sent = 0;
    let failed = 0;
    await Promise.allSettled(
      (subs ?? []).map(async (s) => {
        const req = await buildPushPayload(
          { data: payload, options: { ttl: 60 * 60 * 24, urgency: "high" } },
          { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } },
          vapid,
        );
        const res = await fetch(s.endpoint, req);
        if (res.status === 404 || res.status === 410) {
          // Celular desinstalou o app ou trocou de inscrição: remove; ele se recadastra ao abrir.
          failed++;
          await supabaseAdmin.from("push_subscriptions").delete().eq("id", s.id);
        } else if (res.ok) sent++;
        else {
          failed++;
          console.error("push failed", res.status, await res.text());
        }
      }),
    );
    return { sent, devices: subs.length, failed };
  });

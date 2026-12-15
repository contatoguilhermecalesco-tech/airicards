import { supabase } from "@/integrations/supabase/client";
import { VAPID_PUBLIC_KEY } from "./push-config";
import { sendPush } from "./push.functions";
import type { ProfileId } from "./social-store";

const SW_URL = "/push-sw.js";

export type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on";

function isStandalone() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}
function isIOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}
function supported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export async function getPushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  if (isIOS() && !isStandalone()) return "needs-install";
  if (!supported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration(SW_URL);
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Must be called from a tap (iOS requires a user gesture). */
export async function enablePush(profileId: ProfileId): Promise<PushState> {
  if (!supported()) return getPushState();
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "off";
  const reg = await navigator.serviceWorker.register(SW_URL, { scope: "/" });
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY),
    });
  }
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  const { error } = await supabase.from("push_subscriptions").upsert(
    { profile_id: profileId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth },
    { onConflict: "endpoint" },
  );
  if (error) console.error("save push sub", error);
  return "on";
}

export async function disablePush(): Promise<PushState> {
  const reg = await navigator.serviceWorker.getRegistration(SW_URL);
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
    await sub.unsubscribe();
  }
  return "off";
}

/**
 * Recadastra este celular no push ao abrir o app. A inscrição do celular muda
 * (iOS troca, app reinstalado, servidor apagou por expirar) e, sem isso, o
 * Ajustes mostrava "ligado" mas o servidor não tinha para onde enviar.
 * Só age se a pessoa já permitiu notificações; nunca pede permissão.
 */
export async function syncPushSubscription(profileId: ProfileId): Promise<void> {
  try {
    if (typeof window === "undefined" || !supported()) return;
    if (isIOS() && !isStandalone()) return;
    if (Notification.permission !== "granted") return;
    const reg =
      (await navigator.serviceWorker.getRegistration(SW_URL)) ??
      (await navigator.serviceWorker.register(SW_URL, { scope: "/" }));
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub) {
      // O servidor apaga a inscrição quando a Apple/Google diz que ela expirou.
      // Se ela não está mais no servidor, troca por uma nova (a antiga não recebe).
      const { data: known, error: readErr } = await supabase
        .from("push_subscriptions")
        .select("id")
        .eq("endpoint", sub.endpoint)
        .maybeSingle();
      if (!readErr && !known) {
        await sub.unsubscribe().catch(() => undefined);
        sub = null;
      }
    }
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY),
      });
    }
    const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
    const { error } = await supabase.from("push_subscriptions").upsert(
      { profile_id: profileId, endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth },
      { onConflict: "endpoint" },
    );
    if (error) console.warn("push sync", error);
  } catch (e) {
    console.warn("push sync", e);
  }
}

export type PushResult = { sent: number; devices: number; failed: number; reason?: "no_key" | "disabled" | "no_devices" | "muted" };

/** O servidor recusa textos acima destes limites; corta antes para o push não se perder. */
function fitPush<T extends { title: string; body?: string; url?: string }>(input: T): T {
  const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
  return {
    ...input,
    title: cut(input.title, 120),
    body: input.body === undefined ? undefined : cut(input.body, 400),
    url: input.url && input.url.length <= 200 ? input.url : "/",
  };
}

/** Texto para o Admin: chegou ou por que não chegou. */
export function describePushResult(r: PushResult | null, who: string) {
  if (!r) return "Não deu para falar com o servidor de push.";
  if (r.reason === "no_key") return "O push não está configurado no servidor (falta a chave VAPID_PRIVATE_KEY no Lovable Cloud).";
  if (r.reason === "no_devices") return `Nenhum celular de ${who} está cadastrado. Abra o app instalado no celular e ligue as notificações em Ajustes.`;
  if (r.reason === "muted") return `${who} desligou esse tipo de aviso nas Configurações.`;
  if (r.reason === "disabled") return "Este tipo de push está desligado em Automações.";
  if (r.sent > 0) return `Push entregue para ${r.sent} de ${r.devices} celular(es) de ${who}.`;
  return `O push não chegou a nenhum dos ${r.devices} celular(es) de ${who}. Abra o app no celular para ele se recadastrar.`;
}

/** Envia e espera o resultado (para o Admin mostrar se chegou). */
export async function sendPushNow(input: { to: ProfileId[]; title: string; body?: string; url?: string }): Promise<PushResult | null> {
  try {
    return (await sendPush({ data: fitPush({ body: "", url: "/", ...input }) })) as PushResult;
  } catch (e) {
    console.warn("push", e);
    return null;
  }
}

/** Fire-and-forget phone notification. Never throws. */
export function notifyPhones(input: { to: ProfileId[]; title: string; body?: string; url?: string; kind?: "poke_push" | "study_call_push" | "player_gift_push" }) {
  void sendPush({ data: fitPush({ body: "", url: "/", ...input }) }).catch((e) => console.warn("push", e));
}

/** Red number on the home-screen icon (iOS 16.4+ installed app). */
export function setIconBadge(n: number) {
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  try {
    if (n > 0) void nav.setAppBadge?.(n);
    else void nav.clearAppBadge?.();
  } catch { /* ignore */ }
}

// Emotes do duelo: carrega, envia e recebe ao vivo.
// Sem a tabela (migração ainda não aplicada) `ready` fica falso e a tela do
// duelo continua como antes, sem o botão.
import { emoteForSpot } from "@/lib/emote-spots";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import gg from "@/assets/airi-emotes/airi-duel-gg.png";
import panic from "@/assets/airi-emotes/airi-duel-panic.png";
import { getDynamicCosmetic, useCosmeticRegistryVersion } from "@/lib/cosmetic-registry";
import { useWallet } from "@/lib/wallet-store";
import { useUserPrefs } from "@/lib/user-prefs";
import { EMOTE_BUBBLE_MS, lastEmoteFrom, orderEmoteKeys, type DuelEmote } from "@/lib/duel-emote-rules";

const FREE: Record<string, { name: string; art: string }> = {
  "emote:base_gg": { name: "GG", art: gg },
  "emote:base_reage": { name: "Reage!", art: panic },
};

export type EmoteDef = { key: string; name: string; art: string };

export function emoteByKey(key: string | null | undefined): EmoteDef | null {
  if (!key) return null;
  if (FREE[key]) return { key, ...FREE[key] };
  const dyn = getDynamicCosmetic(key);
  return dyn?.slot === "emote" && dyn.artUrl ? { key, name: dyn.name, art: dyn.artUrl } : null;
}

/** Emotes que eu posso mandar, com o favorito (equipado no perfil) primeiro. */
export function useMyEmotes(): EmoteDef[] {
  useCosmeticRegistryVersion();
  const wallet = useWallet();
  return orderEmoteKeys(wallet.cosmetics, emoteForSpot(wallet, "duel"))
    .map(emoteByKey)
    .filter((e): e is EmoteDef => !!e);
}

type Row = { id: string; duel_id: string; from_profile: string; emote_key: string; created_at: string };
const mapRow = (r: Row): DuelEmote => ({ id: r.id, from: r.from_profile, key: r.emote_key, at: new Date(r.created_at).getTime() });

const seenKey = (duelId: string, meId: string) => `airi.duelEmoteSeen.${meId}.${duelId}`;
let channelSeq = 0;

export function useDuelEmotes(duelId: string, meId: string, oppId: string) {
  const muted = !useUserPrefs().alerts.duelEmotes;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const [ready, setReady] = useState(false);
  const [list, setList] = useState<DuelEmote[]>([]);
  const [incoming, setIncoming] = useState<DuelEmote | null>(null);

  useEffect(() => {
    let alive = true;
    const read = () => localStorage.getItem(seenKey(duelId, meId));

    // Mostra cada emote do adversário uma vez só, mesmo se ele mandou
    // enquanto você estava fora.
    const show = (e: DuelEmote | null) => {
      const art = e && emoteByKey(e.key)?.art;
      if (!e || !art || mutedRef.current) return;
      try {
        if (read() === e.id) return;
        localStorage.setItem(seenKey(duelId, meId), e.id);
      } catch {
        /* sem armazenamento: só mostra */
      }
      // Só abre o balão com a imagem pronta (ele fica pouco tempo na tela).
      const img = new Image();
      img.onload = img.onerror = () => alive && setIncoming(e);
      img.src = art;
    };

    const load = async () => {
      const { data, error } = await (supabase as any)
        .from("duel_emotes")
        .select("*")
        .eq("duel_id", duelId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (!alive || error || !data) return;
      const rows = (data as Row[]).map(mapRow);
      setReady(true);
      setList(rows);
      show(lastEmoteFrom(rows, oppId));
    };

    setReady(false);
    setList([]);
    setIncoming(null);
    void load();
    const channel = supabase
      .channel(`duel-emotes:${duelId}:${++channelSeq}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "duel_emotes", filter: `duel_id=eq.${duelId}` },
        (payload) => {
          if (!alive) return;
          const e = mapRow(payload.new as Row);
          setList((prev) => (prev.some((x) => x.id === e.id) ? prev : [e, ...prev]));
          if (e.from === oppId) show(e);
        },
      )
      .subscribe();
    // No celular a conexão cai em segundo plano: ao voltar, busca de novo.
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
    };
  }, [duelId, meId, oppId]);

  useEffect(() => {
    if (!incoming) return;
    const t = setTimeout(() => setIncoming(null), EMOTE_BUBBLE_MS);
    return () => clearTimeout(t);
  }, [incoming]);

  /** Devolve o motivo quando não deu para mandar. */
  const send = useCallback(
    async (key: string): Promise<string | null> => {
      const { data, error } = await (supabase as any).rpc("send_duel_emote", { p_duel_id: duelId, p_emote_key: key });
      if (error) return error.message || "Confira a conexão e tente de novo.";
      const row = (Array.isArray(data) ? data[0] : data) as Row | null;
      if (row?.id) {
        const e = mapRow(row);
        setList((prev) => (prev.some((x) => x.id === e.id) ? prev : [e, ...prev]));
      }
      return null;
    },
    [duelId],
  );

  const theirs = muted ? null : emoteByKey(lastEmoteFrom(list, oppId)?.key);
  return {
    ready,
    muted,
    send,
    incoming: muted ? null : incoming,
    last: { [meId]: emoteByKey(lastEmoteFrom(list, meId)?.key), [oppId]: theirs } as Record<string, EmoteDef | null>,
  };
}

export type DuelEmotesState = ReturnType<typeof useDuelEmotes>;

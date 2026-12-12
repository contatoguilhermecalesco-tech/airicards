// Mural de recados da turma — bilhetes curtos que somem depois de 7 dias.
import { useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ProfileId } from "@/lib/social-store";

export type SocialNote = {
  id: string;
  profileId: ProfileId;
  body: string;
  color: NoteColor;
  createdAt: string;
};

export type NoteColor = "lilac" | "rose" | "gold" | "mint";
export const NOTE_COLORS: NoteColor[] = ["lilac", "rose", "gold", "mint"];
export const NOTE_MAX = 160;
const NOTE_TTL_MS = 7 * 86_400_000;

type Snapshot = { notes: SocialNote[]; loaded: boolean; missingTable: boolean };
let snap: Snapshot = { notes: [], loaded: false, missingTable: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let started = false;

function mapNote(row: any): SocialNote {
  return {
    id: row.id,
    profileId: row.profile_id,
    body: row.body,
    color: NOTE_COLORS.includes(row.color) ? row.color : "lilac",
    createdAt: row.created_at,
  };
}

function isMissingTable(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205" || /social_notes/.test(error.message ?? "");
}

async function load() {
  const since = new Date(Date.now() - NOTE_TTL_MS).toISOString();
  const { data, error } = await (supabase as any)
    .from("social_notes")
    .select("*")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(30);
  snap = {
    notes: error ? snap.notes : (data ?? []).map(mapNote),
    loaded: true,
    missingTable: isMissingTable(error),
  };
  emit();
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  void load();
  supabase
    .channel("social-notes")
    .on("postgres_changes", { event: "*", schema: "public", table: "social_notes" }, () => {
      void load();
    })
    .subscribe();
}

export function useSocialNotes(): Snapshot {
  return useSyncExternalStore(
    (cb) => {
      start();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => snap,
    () => snap,
  );
}

export async function addSocialNote(
  profileId: ProfileId,
  body: string,
  color: NoteColor,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const clean = body.trim().slice(0, NOTE_MAX);
  if (!clean) return { ok: false, message: "Escreva o recado antes de colar no mural." };
  const { error } = await (supabase as any)
    .from("social_notes")
    .insert({ profile_id: profileId, body: clean, color });
  if (error) {
    console.error("addSocialNote", error);
    return {
      ok: false,
      message: isMissingTable(error)
        ? "O mural ainda não foi ativado no banco."
        : "Não deu para colar o recado. Tente de novo.",
    };
  }
  await load();
  return { ok: true };
}

export async function removeSocialNote(id: string): Promise<void> {
  snap = { ...snap, notes: snap.notes.filter((n) => n.id !== id) };
  emit();
  const { error } = await (supabase as any).from("social_notes").delete().eq("id", id);
  if (error) {
    console.error("removeSocialNote", error);
    void load();
  }
}

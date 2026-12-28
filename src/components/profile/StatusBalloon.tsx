// Balão de status ao lado da foto, como o pensamento do Discord.
import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";

export const STATUS_MAX = 60;

export function StatusBalloon({ text, onSave }: { text: string; onSave?: (t: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!editing) return;
    setDraft(text);
    input.current?.focus();
  }, [editing, text]);

  if (!text && !onSave) return null;

  async function save() {
    if (!onSave || saving) return;
    setSaving(true);
    try {
      await onSave(draft.trim());
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  const bubble = "relative block max-w-full rounded-2xl border border-white/10 bg-[#232228] px-3 py-1.5 text-left text-[12.5px] leading-snug text-white/90";
  const tail = (
    <>
      <span aria-hidden className="absolute -top-[5px] left-3 h-3 w-3 rounded-full bg-[#232228]" />
      <span aria-hidden className="absolute -top-[12px] left-1 h-1.5 w-1.5 rounded-full bg-[#232228]" />
    </>
  );

  if (editing)
    return (
      <form
        className={`${bubble} w-full`}
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
      >
        {tail}
        <input
          ref={input}
          value={draft}
          maxLength={STATUS_MAX}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="No que você está pensando?"
          aria-label="Seu status"
          className="w-full bg-transparent text-[16px] outline-none placeholder:text-white/35 sm:text-[12.5px]"
        />
        <span className="mt-1 flex justify-end gap-3 text-[11px] font-semibold">
          <button type="button" onClick={() => setEditing(false)} className="py-1 text-white/55 hover:text-white">
            Cancelar
          </button>
          <button type="submit" disabled={saving} className="py-1 text-white disabled:opacity-50">
            {saving ? "Salvando…" : "Salvar"}
          </button>
        </span>
      </form>
    );

  if (!onSave)
    return (
      <p className={bubble}>
        {tail}
        <span className="line-clamp-2 break-words">{text}</span>
      </p>
    );
  return (
    <button type="button" onClick={() => setEditing(true)} aria-label={text ? "Editar status" : "Adicionar status"} className={`${bubble} transition hover:brightness-125`}>
      {tail}
      {text ? (
        <span className="line-clamp-2 break-words">{text}</span>
      ) : (
        <span className="inline-flex items-center gap-1 text-white/50">
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} /> Status
        </span>
      )}
    </button>
  );
}

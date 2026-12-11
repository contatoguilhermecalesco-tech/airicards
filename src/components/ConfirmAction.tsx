// Confirmação antes de gastar ou enviar algo: toca o som de aviso e pergunta
// "Comprar X?". Uso: `if (!(await confirmAction({...}))) return;`
// Um único <ConfirmActionHost /> fica no layout raiz.
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { AlertTriangle, Gift, ShoppingBag, Swords } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { CosmeticThumb } from "@/components/shop/CosmeticThumb";
import { ArlysIcon } from "@/components/StatChip";
import { AlertDialog, AlertDialogOverlay, AlertDialogPortal } from "@/components/ui/alert-dialog";
import { getPrefs } from "@/lib/notification-prefs";
import { playConfirmSound } from "@/lib/notification-sound";

export type ConfirmRequest = {
  /** Pergunta completa (usada quando não há `subject`). */
  title: string;
  /** Nome do item/alvo: vira o título grande, com a ação em cima. */
  subject?: string;
  description?: string;
  /** Arlys que vão sair da carteira (mostra o preço e o saldo depois). */
  cost?: number;
  balance?: number;
  confirmLabel?: string;
  kind?: "buy" | "gift" | "bet" | "warn";
  /** Prévia: item da loja (arte do cosmético) ou imagem pronta. */
  thumb?: { id: string; name?: string; payload?: unknown };
  image?: string | null;
  /** Cor do destaque (raridade/cartão). */
  accent?: string;
};

type Pending = ConfirmRequest & { resolve: (ok: boolean) => void };

let pending: Pending | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function confirmAction(req: ConfirmRequest): Promise<boolean> {
  // Só uma pergunta por vez: a anterior é tratada como "cancelar".
  pending?.resolve(false);
  return new Promise((resolve) => {
    pending = { ...req, resolve };
    emit();
  });
}

function settle(ok: boolean) {
  const p = pending;
  pending = null;
  emit();
  p?.resolve(ok);
}

const ICONS = { buy: ShoppingBag, gift: Gift, bet: Swords, warn: AlertTriangle } as const;
const EYEBROW = { buy: "Confirmar compra", gift: "Confirmar presente", bet: "Confirmar aposta", warn: "Confirmar" } as const;

export function ConfirmActionHost() {
  const req = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pending,
    () => null,
  );
  // Mantém o conteúdo durante a animação de saída.
  const [shown, setShown] = useState<Pending | null>(null);
  useEffect(() => {
    if (req) {
      setShown(req);
      if (getPrefs().sound) playConfirmSound();
    }
  }, [req]);

  const r = req ?? shown;
  const kind = r?.kind ?? "buy";
  const Icon = ICONS[kind];
  const accent = r?.accent ?? "#a78bfa";
  const after = r?.cost !== undefined && r.balance !== undefined ? r.balance - r.cost : null;
  const short = after !== null && after < 0;
  const hasPreview = !!(r?.image || r?.thumb);

  return (
    <AlertDialog open={!!req} onOpenChange={(o) => !o && settle(false)}>
      <AlertDialogPortal>
        {/* Acima de qualquer janela da loja/presente (que vão até z-150). */}
        <AlertDialogOverlay className="z-[300] backdrop-blur-[2px]" />
        <AlertDialogPrimitive.Content
          className="fixed left-1/2 top-1/2 z-[300] w-[calc(100%-2rem)] max-w-[360px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl border border-white/10 bg-[#141318] text-center shadow-2xl duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          style={{ ["--cf" as string]: accent }}
        >
          {/* Topo: prévia do item sobre um brilho na cor do destaque */}
          <div
            className="relative grid place-items-center px-6 pb-4 pt-7"
            style={{ background: "radial-gradient(120% 90% at 50% 0%, color-mix(in oklab, var(--cf) 26%, transparent), transparent 70%)" }}
          >
            <div
              className={`relative grid place-items-center overflow-hidden rounded-2xl ring-1 ${hasPreview ? "h-24 w-24 bg-black/30" : "h-16 w-16 rounded-full"}`}
              style={{
                boxShadow: "0 10px 30px -12px color-mix(in oklab, var(--cf) 70%, transparent)",
                ["--tw-ring-color" as string]: "color-mix(in oklab, var(--cf) 45%, transparent)",
                ...(hasPreview ? {} : { background: "color-mix(in oklab, var(--cf) 16%, transparent)", color: "var(--cf)" }),
              }}
            >
              {r?.image ? (
                <img src={r.image} alt="" className="h-full w-full object-cover" draggable={false} />
              ) : r?.thumb ? (
                <span className="grid h-full w-full place-items-center p-2">
                  <CosmeticThumb item={r.thumb} />
                </span>
              ) : (
                <Icon className="h-7 w-7" />
              )}
            </div>
          </div>

          <div className="px-6 pb-6">
            {r?.subject ? (
              <>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em]" style={{ color: "var(--cf)" }}>
                  {EYEBROW[kind]}
                </p>
                <AlertDialogPrimitive.Title className="mt-1.5 text-[19px] font-bold leading-tight text-white">
                  {r.subject}
                </AlertDialogPrimitive.Title>
              </>
            ) : (
              <AlertDialogPrimitive.Title className="text-[18px] font-bold leading-tight text-white">{r?.title}</AlertDialogPrimitive.Title>
            )}
            {r?.description ? (
              <AlertDialogPrimitive.Description className="mt-1.5 text-[13px] leading-snug text-white/55">
                {r.description}
              </AlertDialogPrimitive.Description>
            ) : (
              <AlertDialogPrimitive.Description className="sr-only">{r?.title}</AlertDialogPrimitive.Description>
            )}

            {r?.cost !== undefined && (
              <div className="mt-5 flex items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3">
                <span className="flex items-center gap-1.5 text-[22px] font-bold tabular-nums text-white">
                  <ArlysIcon className="h-5 w-5" />
                  {r.cost.toLocaleString("pt-BR")}
                </span>
                {after !== null && (
                  <span className="text-right text-[11px] leading-tight text-white/45">
                    Saldo depois
                    <span className={`block text-[13px] font-semibold tabular-nums ${short ? "text-rose-400" : "text-white/80"}`}>
                      {after.toLocaleString("pt-BR")}
                    </span>
                  </span>
                )}
              </div>
            )}
            {short && <p className="mt-2 text-[12px] font-medium text-rose-400">Faltam {Math.abs(after!).toLocaleString("pt-BR")} Arlys.</p>}

            <div className="mt-5 grid gap-2">
              <AlertDialogPrimitive.Action
                onClick={() => settle(true)}
                className="flex h-12 items-center justify-center gap-2 rounded-2xl text-[14.5px] font-semibold text-[#141318] transition hover:brightness-110 active:scale-[0.98]"
                style={{ background: "var(--cf)" }}
              >
                <Icon className="h-4 w-4" strokeWidth={2.5} />
                {r?.confirmLabel ?? "Confirmar"}
              </AlertDialogPrimitive.Action>
              <AlertDialogPrimitive.Cancel
                onClick={() => settle(false)}
                className="h-11 rounded-2xl text-[13.5px] font-medium text-white/60 transition hover:bg-white/[0.05] hover:text-white"
              >
                Cancelar
              </AlertDialogPrimitive.Cancel>
            </div>
          </div>
        </AlertDialogPrimitive.Content>
      </AlertDialogPortal>
    </AlertDialog>
  );
}

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouterState, Link } from "@tanstack/react-router";
import { Clock3, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useIsAdmin } from "@/lib/profile";
import { APP_WIDE_KEY, areaLabel, blockingRow, useMaintenance } from "@/lib/maintenance";
import airiWrench from "@/assets/airi-emotes/airi-update-wrench.webp";

/** Contagem até a previsão de retorno ("2h 15min", "8min", "menos de 1 min"). */
function useCountdown(iso: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!iso) return;
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [iso]);
  if (!iso) return null;
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return null;
  const mins = Math.max(0, Math.round((target - now) / 60_000));
  if (mins <= 0) return "menos de 1 min";
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}min`;
  return `${m}min`;
}

/** Tela que o usuário vê numa área em manutenção (também usada na prévia do Admin). */
export function MaintenanceScreen({
  areaKey,
  message,
  expectedReturnAt,
  preview = false,
}: {
  areaKey: string;
  message: string;
  expectedReturnAt: string | null;
  preview?: boolean;
}) {
  const countdown = useCountdown(expectedReturnAt);
  const expected = expectedReturnAt ? new Date(expectedReturnAt) : null;
  const expectedLabel =
    expected && !Number.isNaN(expected.getTime())
      ? new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(expected)
      : null;
  const wholeApp = areaKey === APP_WIDE_KEY;

  return (
    <main className="home-page relative flex min-h-[calc(100dvh-72px)] flex-col items-center justify-center overflow-hidden px-6 pb-28 pt-10 text-center">
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[38%] h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[90px]"
        style={{ background: "color-mix(in oklab, var(--primary) 22%, transparent)" }}
      />
      <img src={airiWrench} alt="" aria-hidden="true" className="relative h-44 w-44 object-contain drop-shadow-[0_18px_30px_rgba(0,0,0,.5)] sm:h-52 sm:w-52" />

      <p className="relative mt-4 text-[12px] font-semibold uppercase tracking-[0.18em] text-primary">
        {wholeApp ? "Manutenção geral" : `${areaLabel(areaKey)} em manutenção`}
      </p>
      <h1 className="relative mt-2 text-[28px] font-bold leading-tight text-white">A Airi está consertando isso</h1>
      <p className="relative mt-3 max-w-md whitespace-pre-line text-balance text-[14.5px] leading-relaxed text-white/65">{message}</p>

      {countdown && (
        <div className="relative mt-7">
          <p className="text-[12px] uppercase tracking-[0.16em] text-white/45">Volta em</p>
          <p className="mt-1 text-[36px] font-bold tabular-nums leading-none text-white">{countdown}</p>
          {expectedLabel && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[12.5px] text-white/50">
              <Clock3 className="h-3.5 w-3.5" /> previsão: {expectedLabel}
            </p>
          )}
        </div>
      )}

      <p className="relative mt-7 max-w-xs text-[12.5px] text-white/45">
        Esta tela some sozinha quando {wholeApp ? "o app" : "a área"} voltar.
      </p>
      {!wholeApp && !preview && (
        <Link
          to="/"
          className="relative mt-5 inline-flex items-center justify-center rounded-full bg-white/[0.08] px-5 py-2.5 text-[13.5px] font-medium text-white transition hover:bg-white/[0.12]"
        >
          Voltar ao início
        </Link>
      )}
    </main>
  );
}

export function MaintenanceGate({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isAdmin = useIsAdmin();
  const { rows, loaded } = useMaintenance();
  const block = loaded ? blockingRow(rows, pathname, isAdmin) : null;

  // Avisa quando a área volta enquanto a pessoa está na tela de manutenção.
  const prev = useRef<{ path: string; blocked: boolean }>({ path: pathname, blocked: false });
  const blocked = !!block && !block.adminBypass;
  useEffect(() => {
    if (prev.current.path === pathname && prev.current.blocked && !blocked) {
      toast.success("Voltou! A área já está disponível.");
    }
    prev.current = { path: pathname, blocked };
  }, [pathname, blocked]);

  if (!block) return <>{children}</>;

  if (block.adminBypass) {
    return (
      <>
        <div className="pointer-events-none sticky top-0 z-30 mx-auto flex max-w-3xl items-center justify-center px-4 pt-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1.5 text-[12px] font-medium text-amber-200 backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5" />
            {areaLabel(block.row.area_key)} em manutenção para os usuários · você entra como Admin
          </span>
        </div>
        {children}
      </>
    );
  }

  return <MaintenanceScreen areaKey={block.row.area_key} message={block.row.message} expectedReturnAt={block.row.expected_return_at} />;
}

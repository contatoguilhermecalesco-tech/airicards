import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChevronRight, Copy } from "lucide-react";
import { useState } from "react";

import { APP_VERSION, useAppVersion } from "@/lib/app-version";
import { useCurrentProfile } from "@/lib/profile";

export const Route = createFileRoute("/sobre")({
  head: () => ({
    meta: [
      { title: "Sobre o airi" },
      { name: "description", content: `Versão ${APP_VERSION} do airi, seu espaço de estudos de inglês.` },
    ],
  }),
  component: AboutPage,
});

const SKILLS: { label: string; color: string }[] = [
  { label: "Leitura", color: "var(--study-reading)" },
  { label: "Escuta", color: "var(--study-listening)" },
  { label: "Fala", color: "var(--study-speaking)" },
  { label: "Gramática", color: "var(--study-grammar)" },
  { label: "Escrita", color: "var(--study-writing)" },
];

function AboutPage() {
  const version = useAppVersion();
  const profile = useCurrentProfile();
  const [copied, setCopied] = useState(false);

  function deviceName() {
    if (typeof navigator === "undefined") return "";
    const ua = navigator.userAgent;
    if (/iPhone/.test(ua)) return "iPhone";
    if (/iPad/.test(ua)) return "iPad";
    if (/Android/.test(ua)) return "Android";
    if (/Windows/.test(ua)) return "Windows";
    if (/Mac OS X/.test(ua)) return "Mac";
    return "Navegador";
  }
  const installed =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true);

  async function copyInfo() {
    const text = [
      `airi v${version}`,
      `Perfil: ${profile?.name ?? "—"}`,
      `Aparelho: ${deviceName()}${installed ? " (app instalado)" : " (navegador)"}`,
      `Data: ${new Date().toLocaleString("pt-BR")}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* sem permissão de copiar */
    }
  }

  return (
    <main className="mx-auto w-full max-w-[560px] px-5 pb-28 pt-8 sm:pt-12">
      {/* Topo */}
      <div className="flex flex-col items-center text-center">
        <img src="/icons/airi-icon-192.png" alt="" className="h-[76px] w-[76px] select-none rounded-[22px] shadow-[0_14px_40px_-16px_color-mix(in_oklab,var(--primary)_70%,transparent)]" draggable={false} />
        <h1 className="mt-4 text-[26px] font-semibold tracking-tight text-foreground">airi</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">Seu espaço de estudos de inglês</p>
        <span className="mt-3 rounded-full bg-primary/12 px-3 py-1 text-[12px] font-semibold tabular-nums text-primary ring-1 ring-primary/25">
          Versão {version}
        </span>
      </div>

      {/* O que é */}
      <section className="mt-10">
        <h2 className="text-[13px] font-medium text-muted-foreground">O que é o airi</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-foreground/90">
          Um lugar para aprender inglês um pouco por dia. Você revisa suas cartas no tempo certo para não esquecer, segue
          uma trilha de 8 semanas e pratica uma habilidade diferente a cada dia, com a Airi acompanhando o caminho.
        </p>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
          {SKILLS.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1.5 text-[13px] text-foreground/80">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      </section>

      {/* Informações */}
      <section className="mt-10">
        <h2 className="text-[13px] font-medium text-muted-foreground">Informações</h2>
        <dl className="mt-2 divide-y divide-white/[0.06] border-y border-white/[0.06]">
          <InfoRow label="Versão" value={`v${version}`} />
          <InfoRow label="Perfil" value={profile?.name ?? "—"} />
          <InfoRow label="Aparelho" value={`${deviceName()} · ${installed ? "app instalado" : "navegador"}`} />
          <InfoRow label="Seus dados" value="Salvos na nuvem" />
        </dl>
        <button
          type="button"
          onClick={copyInfo}
          className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition hover:text-foreground"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copiado" : "Copiar informações (para relatar um problema)"}
        </button>
      </section>

      {/* Links */}
      <section className="mt-10">
        <h2 className="text-[13px] font-medium text-muted-foreground">Mais</h2>
        <nav className="mt-2 divide-y divide-white/[0.06] border-y border-white/[0.06]">
          <LinkRow to="/novidades" title="Novidades" subtitle="O que mudou em cada versão" />
          <LinkRow to="/atualizacoes" title="Status dos recursos" subtitle="Se algo estiver instável, aparece aqui" />
          <LinkRow to="/settings" title="Configurações" subtitle="Som, notificações e preferências" />
        </nav>
      </section>

      <p className="mt-12 text-center text-[11.5px] text-muted-foreground/60">
        airi · v{version} · feito com carinho 💜
      </p>
    </main>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-[14px] text-muted-foreground">{label}</dt>
      <dd className="truncate text-[14px] font-medium tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

function LinkRow({ to, title, subtitle }: { to: "/novidades" | "/atualizacoes" | "/settings"; title: string; subtitle: string }) {
  return (
    <Link to={to} className="group flex items-center justify-between gap-4 py-3.5">
      <span className="min-w-0">
        <span className="block text-[14px] font-medium text-foreground">{title}</span>
        <span className="block text-[12px] text-muted-foreground">{subtitle}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5" />
    </Link>
  );
}

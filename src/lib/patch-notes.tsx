import { useMemo, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { ArrowRight, ExternalLink } from "lucide-react";
import { RarityTag } from "@/components/shop/shop-visuals";

/** Tags de raridade: mesmas cores dos selos da loja. Aceita com ou sem acento. */
const RARITY_TAGS: Record<string, "rare" | "epic" | "legendary" | "mythic"> = {
  RARO: "rare",
  EPICO: "epic",
  LENDARIO: "legendary",
  MITICO: "mythic",
};
const stripAccents = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/* ============================================================
   Riot-style patch notes renderer
   Sintaxe leve suportada:
   - "## Título"        → cabeçalho de seção (bold itálico maiúsculo)
   - "### Sub"          → subcabeçalho
   - "- item"           → lista com bullet colorido
   - **negrito**        → rótulo/negrito
   - "=>" ou "->" ou "⇒" → seta entre valor antigo ⇒ novo
   - [NOVO] [REMOVIDO] [BUG] [AJUSTE] → tags coloridas inline
   - [RARO] [ÉPICO] [LENDÁRIO] [MÍTICO] → selos de raridade (cores da loja)
   - "---"              → divisor
   - [texto](/carteira)  → link para uma aba do app (sozinho na linha vira botão)
   - Primeiro parágrafo antes de qualquer heading → pull-quote em serifa itálica
   ============================================================ */

/** Abas do app que dá para linkar numa patch note. */
export const APP_DESTINATIONS: Array<{ path: string; label: string }> = [
  { path: "/carteira", label: "Carteira" },
  { path: "/shop", label: "Loja" },
  { path: "/perfil", label: "Meu perfil" },
  { path: "/perfil?inv=novo", label: "Meus cosméticos" },
  { path: "/inventory", label: "Power-ups" },
  { path: "/library", label: "Biblioteca" },
  { path: "/study", label: "Estudo" },
  { path: "/review", label: "Revisão" },
  { path: "/exam", label: "Simulado" },
  { path: "/rank", label: "Rank" },
  { path: "/duel", label: "Duelo" },
  { path: "/desafios", label: "Desafios" },
  { path: "/conquistas", label: "Conquistas" },
  { path: "/streak", label: "Streak" },
  { path: "/social", label: "Social" },
  { path: "/marketplace", label: "Marketplace" },
  { path: "/forja", label: "Forja" },
  { path: "/novidades", label: "Novidades" },
  { path: "/settings", label: "Configurações" },
];

/** Só aceita rotas do próprio app ("/algo") ou https — nada de javascript: etc. */
export function safePatchHref(href: string): string | null {
  const h = href.trim();
  if (/^\/(?!\/)\S*$/.test(h)) return h;
  if (/^https:\/\/\S+$/.test(h)) return h;
  return null;
}

const LINK_RE = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;

type Block =
  | { type: "quote"; text: string }
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "hr" }
  | { type: "cta"; label: string; href: string }
  | { type: "img"; src: string; alt: string };

function parseRiotBody(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: string[] | null = null;
  let sawHeading = false;
  let firstParaConsumed = false;

  const flushPara = () => {
    if (para.length) {
      const text = para.join(" ").trim();
      if (text) {
        if (!sawHeading && !firstParaConsumed) {
          blocks.push({ type: "quote", text });
          firstParaConsumed = true;
        } else {
          blocks.push({ type: "p", text });
        }
      }
      para = [];
    }
  };
  const flushList = () => {
    if (list && list.length) {
      blocks.push({ type: "ul", items: list });
    }
    list = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    if (/^##\s+/.test(line)) {
      flushPara();
      flushList();
      sawHeading = true;
      blocks.push({ type: "h2", text: line.replace(/^##\s+/, "") });
      continue;
    }
    if (/^###\s+/.test(line)) {
      flushPara();
      flushList();
      sawHeading = true;
      blocks.push({ type: "h3", text: line.replace(/^###\s+/, "") });
      continue;
    }
    const cta = line.match(/^\[([^\]\n]+)\]\(([^)\s]+)\)$/);
    if (cta && safePatchHref(cta[2])) {
      flushPara();
      flushList();
      blocks.push({ type: "cta", label: cta[1], href: cta[2] });
      continue;
    }
    const im = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/);
    if (im) {
      flushPara();
      flushList();
      blocks.push({ type: "img", alt: im[1], src: im[2] });
      continue;
    }
    if (/^---+$/.test(line)) {
      flushPara();
      flushList();
      blocks.push({ type: "hr" });
      continue;
    }
    if (/^[-*•]\s+/.test(line)) {
      flushPara();
      if (!list) list = [];
      list.push(line.replace(/^[-*•]\s+/, ""));
      continue;
    }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();
  return blocks;
}

/** Link: rota do app navega sem recarregar; https abre em nova aba. */
function PatchLink({
  href,
  children,
  className,
  style,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const router = useRouter();
  if (href.startsWith("https://")) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className} style={style}>
        {children}
      </a>
    );
  }
  return (
    <a
      href={href}
      className={className}
      style={style}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        void router.navigate({ href });
      }}
    >
      {children}
    </a>
  );
}

function InlineRich({ text, accent }: { text: string; accent?: string }) {
  const color = accent ?? "#c4b5fd";
  const parts: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  LINK_RE.lastIndex = 0;
  while ((m = LINK_RE.exec(text)) !== null) {
    const href = safePatchHref(m[2]);
    if (!href) continue;
    if (m.index > last) parts.push(<InlineTags key={"t" + last} text={text.slice(last, m.index)} />);
    parts.push(
      <PatchLink
        key={"l" + m.index}
        href={href}
        className="font-semibold underline decoration-2 underline-offset-[3px] transition hover:opacity-80"
        style={{ color, textDecorationColor: color + "66" }}
      >
        {m[1]}
      </PatchLink>,
    );
    last = m.index + m[0].length;
  }
  if (parts.length === 0) return <InlineTags text={text} />;
  if (last < text.length) parts.push(<InlineTags key={"t" + last} text={text.slice(last)} />);
  return <>{parts}</>;
}

function InlineTags({ text }: { text: string }) {
  const tagRe =
    /\[(NOVO|REMOVIDO|BUG|NOVIDADE|AJUSTE|CONCEPT|ARTE|MOVIMENTO|SOM|PALETA|RARO|[ÉE]PICO|LEND[ÁA]RIO|M[ÍI]TICO)\]/gi;
  const parts: Array<{ kind: "text" | "tag"; value: string }> = [];
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(text)) !== null) {
    if (m.index > lastIndex) {
      parts.push({ kind: "text", value: text.slice(lastIndex, m.index) });
    }
    parts.push({ kind: "tag", value: m[1].toUpperCase() });
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < text.length) {
    parts.push({ kind: "text", value: text.slice(lastIndex) });
  }

  const renderText = (t: string, key: string) => {
    const normalized = t.replace(/=>/g, "⇒").replace(/->/g, "⇒");
    const boldSplit = normalized.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={key}>
        {boldSplit.map((chunk, i) => {
          if (/^\*\*[^*]+\*\*$/.test(chunk)) {
            return (
              <strong key={i} className="font-semibold text-foreground">
                {chunk.slice(2, -2)}
              </strong>
            );
          }
          const arrowSplit = chunk.split(/(⇒)/g);
          return (
            <span key={i}>
              {arrowSplit.map((c, j) =>
                c === "⇒" ? (
                  <span
                    key={j}
                    className="mx-1 font-bold text-foreground/50"
                    aria-hidden
                  >
                    ⇒
                  </span>
                ) : (
                  <span key={j}>{c}</span>
                ),
              )}
            </span>
          );
        })}
      </span>
    );
  };

  return (
    <>
      {parts.map((p, i) => {
        if (p.kind === "text") return renderText(p.value, `t${i}`);
        const tier = RARITY_TAGS[stripAccents(p.value)];
        if (tier) return <RarityTag key={`tag${i}`} rarity={tier} className="mr-1.5" />;
        const styles: Record<string, string> = {
          NOVO: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
          NOVIDADE: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
          REMOVIDO: "bg-rose-500/15 text-rose-300 border-rose-400/30",
          BUG: "bg-amber-500/15 text-amber-300 border-amber-400/30",
          AJUSTE: "bg-sky-500/15 text-sky-300 border-sky-400/30",
          CONCEPT: "bg-fuchsia-500/15 text-fuchsia-200 border-fuchsia-400/30",
          ARTE: "bg-violet-500/15 text-violet-200 border-violet-400/30",
          PALETA: "bg-pink-500/15 text-pink-200 border-pink-400/30",
          MOVIMENTO: "bg-cyan-500/15 text-cyan-200 border-cyan-400/30",
          SOM: "bg-indigo-500/15 text-indigo-200 border-indigo-400/30",
        };
        return (
          <span
            key={`tag${i}`}
            className={`mr-1.5 inline-flex items-center rounded-[3px] border px-1.5 py-[1px] align-middle text-[9.5px] font-bold uppercase tracking-[0.14em] ${styles[p.value] ?? ""}`}
          >
            {p.value}
          </span>
        );
      })}
    </>
  );
}

export function RiotPatchBody({
  text,
  accent,
  compact = false,
}: {
  text: string;
  accent: string;
  compact?: boolean;
}) {
  const blocks = useMemo(() => parseRiotBody(text), [text]);
  if (blocks.length === 0) {
    return (
      <p
        className={
          compact
            ? "text-[13px] leading-relaxed text-foreground/70"
            : "text-[15px] leading-relaxed text-foreground/75"
        }
      >
        {text}
      </p>
    );
  }
  const gap = compact ? "space-y-4" : "space-y-6";
  return (
    <div className={gap}>
      {blocks.map((b, i) => {
        if (b.type === "quote") {
          return (
            <div key={i} className={`relative ${compact ? "pl-5" : "pl-6 sm:pl-8"}`}>
              <span
                aria-hidden
                className={`absolute left-0 top-0 select-none font-serif leading-none ${compact ? "text-[44px]" : "text-[64px]"}`}
                style={{ color: `${accent}bb` }}
              >
                “
              </span>
              <p
                className={
                  compact
                    ? "font-serif text-[14px] italic leading-[1.6] text-foreground/85"
                    : "font-serif text-[17px] italic leading-[1.65] text-foreground/85 sm:text-[18.5px]"
                }
              >
                <InlineRich text={b.text} accent={accent} />
              </p>
            </div>
          );
        }
        if (b.type === "h2") {
          return (
            <div key={i} className={compact ? "pt-2" : "pt-4"}>
              <h2
                className={
                  compact
                    ? "text-[16px] font-black italic uppercase tracking-[0.02em] text-foreground"
                    : "text-[22px] font-black italic uppercase tracking-[0.02em] text-foreground sm:text-[26px]"
                }
                style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
              >
                {b.text}
              </h2>
              <div
                className="mt-2 h-[2px] w-full rounded-full"
                style={{
                  background: `linear-gradient(90deg, ${accent}, ${accent}00)`,
                }}
              />
            </div>
          );
        }
        if (b.type === "h3") {
          return (
            <h3
              key={i}
              className={compact ? "pt-1 text-[12.5px] font-bold text-foreground" : "pt-2 text-[15px] font-bold text-foreground"}
            >
              <InlineTags text={b.text} />
            </h3>
          );
        }
        if (b.type === "img") {
          return <PatchImage key={i} src={b.src} alt={b.alt} accent={accent} />;
        }
        if (b.type === "hr") {
          return <hr key={i} className="border-white/10" />;
        }
        if (b.type === "cta") {
          const external = b.href.startsWith("https://");
          const where = external
            ? b.href.replace(/^https:\/\//, "")
            : (APP_DESTINATIONS.find((d) => d.path === b.href)?.label ?? b.href);
          return (
            <PatchLink
              key={i}
              href={b.href}
              className={"group flex w-full items-center gap-3 rounded-2xl border text-left transition hover:brightness-110 active:scale-[0.99] " + (compact ? "px-3.5 py-2.5" : "px-4 py-3.5 sm:px-5")}
              style={{ borderColor: accent + "55", background: "linear-gradient(90deg, " + accent + "26, " + accent + "0d)" }}
            >
              <span className="min-w-0 flex-1">
                <span className={"block font-semibold text-foreground " + (compact ? "text-[13px]" : "text-[15px]")}>{b.label}</span>
                <span className="block truncate text-[11px] text-foreground/50">{where}</span>
              </span>
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full transition group-hover:translate-x-0.5"
                style={{ background: accent, color: "#0b0b10" }}
              >
                {external ? <ExternalLink className="h-4 w-4" strokeWidth={2.5} /> : <ArrowRight className="h-4 w-4" strokeWidth={2.5} />}
              </span>
            </PatchLink>
          );
        }
        if (b.type === "ul") {
          return (
            <ul key={i} className="space-y-2 pl-1">
              {b.items.map((item, j) => (
                <li
                  key={j}
                  className={
                    compact
                      ? "relative pl-4 text-[12.5px] leading-[1.6] text-foreground/75"
                      : "relative pl-5 text-[14.5px] leading-[1.65] text-foreground/75 sm:text-[15.5px]"
                  }
                >
                  <span
                    aria-hidden
                    className="absolute left-0 top-[0.65em] h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: accent }}
                  />
                  <InlineRich text={item} accent={accent} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p
            key={i}
            className={
              compact
                ? "text-[13px] leading-[1.7] text-foreground/75"
                : "text-[15px] leading-[1.75] text-foreground/75 sm:text-[16px]"
            }
          >
            <InlineRich text={b.text} accent={accent} />
          </p>
        );
      })}
    </div>
  );
}

export const RIOT_NOTES_PLACEHOLDER = `Um parágrafo de abertura vira uma citação em serifa itálica — o "olá, jogador" do patch.

## Destaques da atualização
Um parágrafo curto contextualizando o que vem por aí neste patch.

## Estudo
### Cartas inimigas
- [NOVO] **Escudo de HP:** agora cada erro consome HP visível na tela.
- **Vibração no erro:** desativada => reativada em 15ms
- [AJUSTE] **Tempo de recarga:** 120s ⇒ 90s

## Social
### Duelo
- [REMOVIDO] Botão "encerrar duelo" aparecia duplicado.
- [BUG] Placar não atualizava ao vencer por WO.

## Carteira
Seus Arlys agora ficam na [Carteira](/carteira), com todo o histórico.
[Abrir minha carteira](/carteira)

---

Feche com uma linha celebrando a mudança ou agradecendo o feedback da galera.`;

function PatchImage({ src, alt, accent }: { src: string; alt: string; accent: string }) {
  const [open, setOpen] = useState(false);
  return (
    <figure className="my-2">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Ampliar imagem"
        className="block w-full overflow-hidden rounded-2xl border border-white/10 bg-black/30"
        style={{ boxShadow: `0 10px 40px -18px ${accent}88` }}
      >
        <img src={src} alt={alt || "Imagem ilustrativa"} loading="lazy" className="mx-auto max-h-[480px] w-auto max-w-full object-contain" />
      </button>
      {alt && <figcaption className="mt-2 text-center text-[12px] text-foreground/50">{alt}</figcaption>}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-background/95 p-4 backdrop-blur-sm"
          style={{ paddingTop: "max(1rem, env(safe-area-inset-top))", paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          <button type="button" aria-label="Fechar" onClick={() => setOpen(false)} className="absolute right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-xl text-foreground" style={{ top: "max(0.75rem, env(safe-area-inset-top))" }}>×</button>
          <img src={src} alt={alt} className="max-h-[85dvh] max-w-full rounded-xl object-contain" />
          {alt && <p className="mt-3 text-center text-[13px] text-foreground/70">{alt}</p>}
        </div>
      )}
    </figure>
  );
}

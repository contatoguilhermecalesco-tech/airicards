// Peças do Admin para enviar uma arte e escolher o enquadramento (Passe e Início).
import { useRef, useState } from "react";
import { ImagePlus, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { DEFAULT_FRAME, type ArtFrame } from "@/lib/battle-pass";

type Size = { w: number; h: number };
/** Mesma proporção do palco do passe (celular ~375×400, PC ~1024×640). */
const STAGE_SIZES: { m: Size; d?: Size } = { m: { w: 96, h: 102 }, d: { w: 176, h: 110 } };
/** Um ajuste só, igual no celular e no PC. */
const both = ({ x, y, z }: { x: number; y: number; z: number }): ArtFrame => ({ mx: x, my: y, mz: z, dx: x, dy: y, dz: z });

export function ArtSlot({
  url,
  wide,
  onUpload,
  onRemove,
  removable = !!url,
  savedHint = "Salve o rascunho ou publique para guardar.",
}: {
  url?: string;
  wide?: boolean;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => void;
  /** Falso quando a arte mostrada é a padrão (nada para tirar). */
  removable?: boolean;
  savedHint?: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <label
        className={`relative grid shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-white/15 bg-black/30 text-muted-foreground hover:border-white/30 ${wide ? "aspect-video w-full max-w-[220px]" : "h-16 w-16"}`}
      >
        {url ? <img src={url} alt="" className={`h-full w-full ${wide ? "object-cover" : "object-contain"}`} /> : busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
        <input
          type="file"
          accept="image/png,image/webp,image/jpeg"
          className="hidden"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            try {
              await onUpload(file);
              toast.success("Imagem enviada", { description: savedHint });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Não foi possível enviar a imagem.");
            } finally {
              setBusy(false);
            }
          }}
        />
        {url && busy && (
          <span className="absolute inset-0 grid place-items-center bg-black/60">
            <Loader2 className="h-4 w-4 animate-spin" />
          </span>
        )}
      </label>
      {removable ? (
        <button type="button" onClick={onRemove} className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
          Tirar
        </button>
      ) : (
        <span className="inline-flex items-center gap-1 text-[10.5px] text-muted-foreground">
          <Upload className="h-3 w-3" /> {url ? "Toque para trocar" : "Toque para enviar"}
        </span>
      )}
    </div>
  );
}

/** Prévia do recorte, igual ao palco do passe. */
function FramePreview({ url, x, y, z, w, h, fade }: { url: string; x: number; y: number; z: number; w: number; h: number; fade?: boolean }) {
  return (
    <div className="relative overflow-hidden rounded-md bg-black" style={{ width: w, height: h }}>
      <img
        src={url}
        alt=""
        draggable={false}
        className="h-full w-full object-cover"
        style={{ objectPosition: `${x}% ${y}%`, transformOrigin: `${x}% ${y}%`, transform: `scale(${z})` }}
      />
      {fade && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-black" />}
    </div>
  );
}

/**
 * Enquadramento da arte larga: posição (horizontal e vertical) e zoom, com
 * ajuste separado para celular e PC. Arrastar a prévia também move a arte.
 */
export function FramePicker({
  url,
  value,
  onChange,
  sizes = STAGE_SIZES,
  base = DEFAULT_FRAME,
  textSide = true,
}: {
  url: string;
  value: ArtFrame;
  onChange: (v: ArtFrame) => void;
  /** Tamanho das prévias, na proporção de onde a arte aparece. Sem `d`, um ajuste só vale para tudo. */
  sizes?: { m: Size; d?: Size };
  /** Valores do "Voltar ao padrão". */
  base?: ArtFrame;
  /** Mostra a escolha do lado do texto no PC. */
  textSide?: boolean;
}) {
  const devices = sizes.d ? (["m", "d"] as const) : (["m"] as const);
  const [device, setDevice] = useState<"m" | "d">("m");
  const x = device === "m" ? value.mx : value.dx;
  const y = device === "m" ? value.my : value.dy;
  const z = device === "m" ? value.mz : value.dz;
  const set = (patch: Partial<{ x: number; y: number; z: number }>) =>
    onChange(
      !sizes.d
        ? both({ x: patch.x ?? x, y: patch.y ?? y, z: patch.z ?? z })
        : device === "m"
        ? { ...value, mx: patch.x ?? value.mx, my: patch.y ?? value.my, mz: patch.z ?? value.mz }
        : { ...value, dx: patch.x ?? value.dx, dy: patch.y ?? value.dy, dz: patch.z ?? value.dz },
    );
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const pct = (v: number) => Math.min(100, Math.max(0, Math.round(v)));
  return (
    <div className="mt-2 rounded-lg bg-black/20 p-2.5">
      <div className="mb-2 flex items-center gap-1">
        <span className="mr-auto text-[11px] font-medium text-muted-foreground">Enquadramento</span>
        {sizes.d && devices.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setDevice(k)}
            className={`h-7 rounded-md px-2.5 text-[11.5px] font-semibold ${device === k ? "bg-white/10 text-foreground" : "text-muted-foreground"}`}
          >
            {k === "m" ? "Celular" : "PC"}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-start gap-3">
        {devices.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setDevice(k)}
            onPointerDown={(e) => {
              if (k !== device) return;
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              drag.current = { px: e.clientX, py: e.clientY, x, y };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || k !== device) return;
              // Arrastar para a direita mostra mais da esquerda (como mover a foto).
              const { w, h } = sizes[k] ?? sizes.m;
              set({ x: pct(d.x - ((e.clientX - d.px) / w) * 50 / z), y: pct(d.y - ((e.clientY - d.py) / h) * 50 / z) });
            }}
            onPointerUp={() => (drag.current = null)}
            className={`touch-none rounded-lg p-0.5 ${k === device ? "cursor-move ring-2 ring-[#c4b5fd]" : "opacity-60"}`}
            title={k === device ? "Arraste para mover a arte" : k === "m" ? "Editar o celular" : "Editar o PC"}
          >
            <FramePreview url={url} x={k === "m" ? value.mx : value.dx} y={k === "m" ? value.my : value.dy} z={k === "m" ? value.mz : value.dz} {...(sizes[k] ?? sizes.m)} fade={k === "m"} />
            {sizes.d && <span className="mt-0.5 block text-center text-[10px] text-muted-foreground">{k === "m" ? "Celular" : "PC"}</span>}
          </button>
        ))}
        <div className="min-w-[180px] flex-1 space-y-1.5">
          <FrameSlider label="Horizontal" value={x} min={0} max={100} onChange={(v) => set({ x: v })} format={(v) => (v < 20 ? "esquerda" : v > 80 ? "direita" : v === 50 ? "centro" : `${v}%`)} />
          <FrameSlider label="Vertical" value={y} min={0} max={100} onChange={(v) => set({ y: v })} format={(v) => (v < 20 ? "topo" : v > 80 ? "base" : v === 50 ? "meio" : `${v}%`)} />
          <FrameSlider label="Zoom" value={Math.round(z * 100)} min={100} max={300} step={5} onChange={(v) => set({ z: v / 100 })} format={(v) => `${v}%`} />
          {device === "d" && textSide && (
            <div className="flex items-center gap-2 pt-0.5">
              <span className="w-[72px] shrink-0 text-[11px] text-muted-foreground">Texto no PC</span>
              {(["left", "right"] as const).map((sd) => {
                const on = (value.side ?? "left") === sd;
                return (
                  <button
                    key={sd}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      const next = { ...value };
                      if (sd === "right") next.side = "right";
                      else delete next.side;
                      onChange(next);
                    }}
                    className={`h-7 rounded-md px-2.5 text-[11.5px] font-semibold ${on ? "bg-white/10 text-foreground" : "text-muted-foreground"}`}
                  >
                    {sd === "left" ? "Esquerda" : "Direita"}
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="button"
            onClick={() =>
              onChange(!sizes.d ? both({ x: base.mx, y: base.my, z: 1 }) : device === "m" ? { ...value, mx: base.mx, my: base.my, mz: 1 } : { ...value, dx: base.dx, dy: base.dy, dz: 1 })
            }
            className="text-[11px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Voltar ao padrão{sizes.d ? (device === "m" ? " (celular)" : " (PC)") : ""}
          </button>
        </div>
      </div>
      <p className="mt-1.5 text-[10.5px] text-muted-foreground">Dica: arraste a prévia selecionada para mover a arte.</p>
    </div>
  );
}

function FrameSlider({
  label: text,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
}) {
  return (
    <label className="block">
      <span className="flex justify-between text-[11px] text-muted-foreground">
        <span>{text}</span>
        <span className="tabular-nums text-foreground/80">{format(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#c4b5fd]" />
    </label>
  );
}

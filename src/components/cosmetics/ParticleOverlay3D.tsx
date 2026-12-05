import { useEffect, useRef, useState } from "react";
import type { OverlayKind } from "@/lib/cosmetic-registry";
import { motionSettings, particlePosition, particleSeed, type OverlayMotion } from "@/lib/overlay-motion";

export type ParticleOverlayProps = OverlayMotion & {
  kind: OverlayKind;
  color: string;
  artUrl?: string | null;
  still: boolean;
  fallback: React.ReactNode;
};

/** Transparent, unframed scene. Imported only after hydration by DynamicOverlay. */
export default function ParticleOverlay3D(props: ParticleOverlayProps) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const { kind, color, artUrl, still, speed, density, size } = props;
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};
    setFailed(false);
    void import("three").then(async (T) => {
      if (disposed) return;
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setClearColor(0, 0);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      el.appendChild(renderer.domElement);
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(45, 1, 0.1, 30);
      camera.position.z = 6;
      const settings = motionSettings({ speed, density, size });
      const materials: InstanceType<typeof T.SpriteMaterial>[] = [];
      let texture: InstanceType<typeof T.Texture> | undefined;
      let raf = 0;
      let active = true;
      let elapsed = 0;
      let last = 0;
      const resize = new ResizeObserver(() => {
        const { width, height } = el.getBoundingClientRect();
        renderer.setSize(Math.max(1, width), Math.max(1, height), false);
        camera.aspect = Math.max(1, width) / Math.max(1, height);
        camera.updateProjectionMatrix();
      });
      const visibility = new IntersectionObserver(([entry]) => { active = entry?.isIntersecting ?? false; });
      const lost = (event: Event) => { event.preventDefault(); setFailed(true); };
      renderer.domElement.addEventListener("webglcontextlost", lost);
      cleanup = () => {
        cancelAnimationFrame(raf);
        resize.disconnect(); visibility.disconnect();
        renderer.domElement.removeEventListener("webglcontextlost", lost);
        materials.forEach((m) => m.dispose()); texture?.dispose(); renderer.dispose();
        renderer.domElement.remove();
      };
      try {
        if (artUrl) {
          texture = await new T.TextureLoader().loadAsync(artUrl);
          texture.colorSpace = T.SRGBColorSpace;
        } else {
          const canvas = document.createElement("canvas"); canvas.width = canvas.height = 64;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas unavailable");
          ctx.fillStyle = "white";
          if (kind === "petals") {
            ctx.beginPath(); ctx.moveTo(10, 50); ctx.bezierCurveTo(5, 5, 60, 4, 54, 16); ctx.bezierCurveTo(61, 52, 30, 58, 10, 50); ctx.fill();
          } else if (kind === "paper") {
            ctx.beginPath(); ctx.moveTo(32, 4); ctx.lineTo(60, 26); ctx.lineTo(50, 60); ctx.lineTo(14, 60); ctx.lineTo(4, 26); ctx.closePath(); ctx.fill();
          } else {
            const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
            g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(kind === "snow" ? 0.5 : 0.15, "rgba(255,255,255,.8)"); g.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
          }
          texture = new T.CanvasTexture(canvas); texture.colorSpace = T.SRGBColorSpace;
        }
        if (disposed) { texture.dispose(); return; }
        const sprites = Array.from({ length: kind === "fog" ? 6 : settings.density }, (_, i) => {
          const mat = new T.SpriteMaterial({ map: texture, color: artUrl ? undefined : color, transparent: true, depthWrite: false, opacity: kind === "fog" ? 0.2 : 0.8 });
          materials.push(mat);
          const sprite = new T.Sprite(mat); scene.add(sprite); return { sprite, seed: particleSeed(i) };
        });
        resize.observe(el); visibility.observe(el);
        const frame = (now: number) => {
          raf = requestAnimationFrame(frame);
          const delta = last ? Math.min((now - last) / 1000, 0.05) : 0; last = now;
          if (!active || document.hidden) return;
          if (!still) elapsed += delta;
          sprites.forEach(({ sprite, seed }, i) => {
            const pos = particlePosition(i, elapsed, settings.speed, kind === "embers");
            const z = (pos.z - 0.5) * 2;
            const height = 2 * Math.tan(Math.PI / 8) * (6 - z);
            sprite.position.set((pos.x - 0.5) * height * camera.aspect, (pos.y - 0.5) * height, z);
            const scale = (kind === "fog" ? 2 : artUrl ? 0.2 : kind === "petals" || kind === "paper" ? 0.15 : 0.06) * settings.size * (0.6 + seed.z);
            sprite.scale.set(scale, scale, 1);
            sprite.material.rotation = seed.turn + elapsed * settings.speed * (kind === "petals" || kind === "paper" || artUrl ? 0.35 : 0.05);
            sprite.material.opacity = (kind === "fog" ? 0.2 : 0.85) * Math.min(1, pos.y * 8, (1 - pos.y) * 8);
          });
          renderer.render(scene, camera);
          el.dataset.sceneReady = "true";
          el.dataset.motionTime = elapsed.toFixed(3);
        };
        raf = requestAnimationFrame(frame);
      } catch { if (!disposed) setFailed(true); }
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; cleanup(); };
  }, [kind, color, artUrl, still, speed, density, size]);
  return <div ref={host} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">{failed && props.fallback}</div>;
}

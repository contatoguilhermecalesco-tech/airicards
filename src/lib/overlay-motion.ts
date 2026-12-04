export type OverlayMotion = {
  renderer?: "css" | "3d";
  speed?: number;
  density?: number;
  size?: number;
};
export function motionSettings(config: OverlayMotion) {
  const clamp = (v: number | undefined, fallback: number, min: number, max: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  return {
    speed: clamp(config.speed, 1, 0.25, 3),
    density: Math.round(clamp(config.density, 26, 6, 60)),
    size: clamp(config.size, 1, 0.4, 3),
  };
}
export function particleSeed(i: number) {
  const rand = (n: number) => { const x = Math.sin(n * 9301 + 49297) * 233280; return x - Math.floor(x); };
  return { x: rand(i + 1), y: rand(i + 7), z: rand(i + 13), turn: rand(i + 19) * Math.PI * 2 };
}
export function particlePosition(i: number, seconds: number, speed: number, rising: boolean) {
  const seed = particleSeed(i);
  const phase = (seed.y + seconds * speed * (0.035 + seed.z * 0.035)) % 1;
  return { x: seed.x + Math.sin(seconds * 0.6 + seed.turn) * 0.035, y: rising ? phase : 1 - phase, z: seed.z };
}

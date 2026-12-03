import type { CSSProperties } from "react";

/** Shared animated snow for the shop, own profile and public profile. */
export function ChristmasSnow() {
  return (
    <div aria-hidden className="christmas-snow">
      {Array.from({ length: 24 }, (_, i) => (
        <span key={i} className="christmas-snowflake" style={{
          "--snow-left": `${(i * 37 + 7) % 100}%`,
          "--snow-size": `${2 + (i % 4)}px`,
          "--snow-duration": `${7 + (i % 6)}s`,
          "--snow-delay": `${-((i * 3) % 13)}s`,
          "--snow-drift": `${(i % 2 ? 1 : -1) * (10 + i % 20)}px`,
        } as CSSProperties} />
      ))}
    </div>
  );
}
import { test, expect } from "bun:test";
import { motionSettings, particlePosition } from "./overlay-motion";

test("saved particle settings preserve speed, density and size", () => {
  expect(motionSettings(JSON.parse(JSON.stringify({ speed: 2, density: 42, size: 1.8 })))).toEqual({ speed: 2, density: 42, size: 1.8 });
});
test("particle positions move over time with depth and opposite ember direction", () => {
  const start = particlePosition(4, 0, 1, false);
  const falling = particlePosition(4, 1, 1, false);
  const risingStart = particlePosition(4, 0, 1, true);
  const rising = particlePosition(4, 1, 1, true);
  expect(falling.y).toBeLessThan(start.y);
  expect(rising.y).toBeGreaterThan(risingStart.y);
  expect(falling.z).toBe(start.z);
  expect(falling.x).not.toBe(start.x);
});
test("malformed cached settings remain in phone-safe bounds", () => {
  expect(motionSettings({ speed: NaN, density: 999, size: -1 })).toEqual({ speed: 1, density: 60, size: 0.4 });
});

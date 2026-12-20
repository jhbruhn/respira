import { checkLayout, fitsLayout } from "@/utils/hoopLayout";
import { it, expect, vi } from "vitest";
import { usePatternRotationUpload } from "@/hooks/domain/usePatternRotationUpload";
import { detect } from "./detect.mjs";
import { resolveHoop, useHoopStore } from "@/stores/useHoopStore";
import { renderHook } from "@testing-library/react";
import { usePatternValidation } from "@/hooks/domain/usePatternValidation";
import type { PesPatternData } from "@/formats/import/pesImporter";

// Independent raster fixture in mm. No photographs, device IDs or LAN access.
function sample(small: boolean, count = 4) {
  const width = 800,
    height = 800;
  const data = new Uint8ClampedArray(width * height * 4);
  const glyphs = small
    ? [[18, 19, 29, 35, 36, 42, 44, 45]]
    : [
        [18, 20, 27, 28, 44, 45],
        [18, 19, 35, 36, 43, 45],
      ];
  for (let i = 0; i < width * height; i++) {
    let x = ((i % width) + 0.5 - 400) / 4,
      y = (Math.floor(i / width) + 0.5 - 400) / 4;
    const radius = Math.max(Math.abs(x), Math.abs(y));
    let l = radius < (small ? 46.5 : 63.5) ? 205 : 25;
    for (let j = 0; j < count; j++) {
      let u = x + (small ? 33 : 36),
        v = y + (small ? 57.5 : 78);
      if (!small && j % 2) {
        u = -u;
        v = -v;
      }
      const col = Math.floor((u + 5.8) / 1.45),
        row = Math.floor((v + 5.8) / 1.45);
      if (col >= 0 && col < 8 && row >= 0 && row < 8) {
        l =
          !col ||
          !row ||
          col === 7 ||
          row === 7 ||
          glyphs[j % glyphs.length].includes(row * 8 + col)
            ? 245
            : 12;
      }
      const next = y;
      y = -x;
      x = next;
    }
    data.fill(l, i * 4, i * 4 + 3);
    data[i * 4 + 3] = 255;
  }
  return { data, width, height } as ImageData;
}
it.each([70, 100])(
  "identifies %i mm by markers and scales the field to the fitted opening",
  (field) => {
    const { field: actual, opening, corners } = detect(sample(field === 70));
    expect(actual).toBe(field);
    expect(
      (corners[1][0] - corners[0][0]) / (opening[1][0] - opening[0][0]),
    ).toBeCloseTo(field / (field === 70 ? 95.5 : 130), 3);
  },
);
it("refuses an incomplete frame", () =>
  expect(() => detect(sample(true, 3))).toThrow());
const machine = { maxWidth: 1000, maxHeight: 1000 };
it("uses the smaller photo field even on a 100 mm machine and retains it after removal", () => {
  const store = useHoopStore;
  store.getState().select(null);
  store.getState().identify(70);
  expect(resolveHoop(machine, store.getState())).toMatchObject({
    maxWidth: 700,
    conflict: false,
  });
  store.getState().identify(null);
  expect(resolveHoop(null, store.getState()).maxWidth).toBe(700);
  store.getState().select(null);
});
it("blocks an incompatible selection or larger photo", () => {
  const small = { maxWidth: 700, maxHeight: 700 };
  expect(resolveHoop(small, { manual: null, detected: null }).field).toBe(70);
  expect(resolveHoop(small, { manual: null, detected: 100 }).conflict).toBe(
    true,
  );
  expect(resolveHoop(machine, { manual: 70, detected: 100 }).conflict).toBe(
    true,
  );
  expect(resolveHoop(machine, { manual: 100, detected: 70 }).conflict).toBe(
    true,
  );
});
it("validates the 35 mm limit after offsets and rotation", () => {
  const check = (x: number, angle: number, manual: 70 | 100) =>
    renderHook(() =>
      usePatternValidation({
        machineInfo: resolveHoop(machine, { manual, detected: null }),
        pesData: {
          bounds: { minX: -300, maxX: 300, minY: -300, maxY: 300 },
        } as PesPatternData,
        patternOffset: { x, y: 0 },
        patternRotation: angle,
      }),
    ).result.current.fits;
  expect(check(50, 0, 70)).toBe(true);
  expect(check(51, 0, 70)).toBe(false);
  expect(check(0, 45, 70)).toBe(false);
  expect(check(0, 45, 100)).toBe(true);
});

it("checks actual integer offsets when the PES origin is off centre", () => {
  const bounds = { minX: 100, maxX: 700, minY: -100, maxY: 100 };
  expect(fitsLayout(bounds, { x: 50, y: 0 }, 70)).toBe(true);
  expect(() => checkLayout(bounds, { x: 50.6, y: 0 }, 70)).toThrow(/70 mm/);
  expect(fitsLayout(bounds, { x: 51, y: 0 }, 100)).toBe(true);
  expect(fitsLayout(bounds, { x: 0, y: NaN }, 100)).toBe(false);
});

it("stops an oversized pattern before locking the preview or contacting PP1", async () => {
  const uploadPattern = vi.fn(),
    setUploadedPattern = vi.fn();
  const hook = renderHook(() =>
    usePatternRotationUpload({ field: 70, uploadPattern, setUploadedPattern }),
  );
  const pattern = {
    bounds: { minX: -360, maxX: 360, minY: -40, maxY: 40 },
    penData: new Uint8Array(),
  } as PesPatternData;
  await expect(
    hook.result.current.handleUpload(pattern, "test.pes", { x: 0, y: 0 }, 0),
  ).rejects.toThrow(/70 mm/);
  expect(uploadPattern).not.toHaveBeenCalled();
  expect(setUploadedPattern).not.toHaveBeenCalled();
});

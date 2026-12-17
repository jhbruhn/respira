import { describe, expect, it } from "vitest";
import { MachineStatus } from "../types/machine";
import { canResumeSewing, canStartSewing } from "./machineStateHelpers";

describe("sewing actions for machine states", () => {
  it("allows starting from SEWING_WAIT before the first stitch", () => {
    expect(canStartSewing(MachineStatus.SEWING_WAIT)).toBe(true);
    expect(canResumeSewing(MachineStatus.SEWING_WAIT)).toBe(false);
  });

  it("offers resume, not a new start, from SEWING_WAIT with progress", () => {
    expect(canStartSewing(MachineStatus.SEWING_WAIT, true)).toBe(false);
    expect(canResumeSewing(MachineStatus.SEWING_WAIT, true)).toBe(true);
  });

  it("preserves start after mask trace completes", () => {
    expect(canStartSewing(MachineStatus.MASK_TRACE_COMPLETE)).toBe(true);
  });

  it("does not offer sewing actions for unrelated states", () => {
    expect(canStartSewing(MachineStatus.IDLE)).toBe(false);
    expect(canResumeSewing(MachineStatus.STOP)).toBe(false);
  });
});

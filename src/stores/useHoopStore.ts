import { create } from "zustand";
export type Field = 70 | 100;
type Limit = { maxWidth: number; maxHeight: number };
type Selection = { manual: Field | null; detected: Field | null };

// The machine reports maximum dimensions at connection time. They may
// describe the machine rather than the frame currently on its carriage.
export function resolveHoop(
  machine: Limit | null,
  { manual, detected }: Selection,
) {
  const limit = Math.min(machine?.maxWidth ?? 1000, machine?.maxHeight ?? 1000);
  const field = detected ?? manual ?? (limit === 700 ? 70 : 100);
  const conflict =
    field * 10 > limit ||
    (manual !== null && detected !== null && manual !== detected);
  const size = Math.min(limit, field * 10, (manual ?? 100) * 10);
  return { field, conflict, maxWidth: size, maxHeight: size };
}
export const useHoopStore = create<
  Selection & {
    select: (field: Field | null) => void;
    identify: (field: Field | null) => void;
  }
>((set) => ({
  manual: null,
  detected: null,
  select: (manual) => set({ manual, detected: null }),
  identify: (detected) =>
    set((state) => ({
      detected,
      // Removing a photo must not silently enlarge a 70 mm working area.
      manual: detected === null && state.detected === 70 ? 70 : state.manual,
    })),
}));

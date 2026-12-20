import { useState } from "react";
import { normalizeAngle } from "@/utils/rotationUtils";

type Point = { x: number; y: number };
const button =
  "rounded border border-gray-300 dark:border-gray-600 hover:bg-primary-100 dark:hover:bg-primary-900 disabled:opacity-40 h-7";
export const panel =
  "bg-white/95 dark:bg-gray-800/95 backdrop-blur-sm p-2 rounded-lg shadow-lg text-xs tabular-nums text-gray-900 dark:text-gray-100";
function parseTenths(text: string) {
  const value = text.trim().replace(",", ".");
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return null;
  const n = Math.round(Number(value) * 10);
  return Number.isSafeInteger(n) ? n : null;
}
function Entry({
  label,
  value,
  edit,
  step,
  apply,
  cancel,
}: {
  label: string;
  value: string;
  edit: (text: string) => void;
  step: (delta: number) => void;
  apply: () => void;
  cancel: () => void;
}) {
  return (
    <div className="flex items-center gap-1 my-1">
      <span className="w-3">{label}</span>
      <button
        type="button"
        className={button + " w-6"}
        aria-label={label + " -0.1"}
        onClick={() => step(-1)}
      >
        −
      </button>
      <input
        aria-label={label === "\u00b0" ? "Rotation angle" : label}
        aria-invalid={parseTenths(value) === null}
        className="rounded border bg-background h-7 w-0 flex-1 text-center aria-invalid:border-red-500"
        value={value}
        onChange={(e) => edit(e.target.value)}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            apply();
          }
          if (e.key === "Escape") cancel();
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            step((e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1));
          }
        }}
      />
      <button
        type="button"
        className={button + " w-6"}
        aria-label={label + " +0.1"}
        onClick={() => step(1)}
      >
        +
      </button>
    </div>
  );
}
function mm(units: number) {
  return (Math.round(units) / 10).toFixed(1);
}
export function Coordinates({
  offset,
  move,
}: {
  offset: Point;
  move: (point: Point) => void;
}) {
  const [relative, setRelative] = useState(false);
  const [draft, setDraft] = useState<Partial<Record<keyof Point, string>>>({});
  const [lastOffset, setLastOffset] = useState(offset);
  if (lastOffset.x !== offset.x || lastOffset.y !== offset.y) {
    setLastOffset(offset);
    if (Object.keys(draft).length) setDraft({});
  }
  const axes = ["x", "y"] as const;
  function target(axis: keyof Point) {
    const text = draft[axis];
    if (text === undefined) return offset[axis];
    const n = parseTenths(text);
    return n === null ? null : relative ? offset[axis] + n : n;
  }
  const x = target("x"),
    y = target("y");
  function apply() {
    if (x === null || y === null) return;
    move({ x, y });
    setDraft({});
  }
  return (
    <>
      <output className="block text-center text-primary-600 dark:text-primary-400 font-semibold mt-2">
        X {mm(offset.x)} · Y {mm(offset.y)} mm
      </output>
      <label
        className="flex gap-1 items-center my-1"
        title="Unchecked sets the center position. Positive X moves right, positive Y moves down."
      >
        <input
          type="checkbox"
          checked={relative}
          onChange={(e) => {
            setRelative(e.target.checked);
            setDraft({});
          }}
        />{" "}
        Move by (mm)
      </label>
      {axes.map((axis) => (
        <Entry
          key={axis}
          label={axis.toUpperCase()}
          value={draft[axis] ?? (relative ? "0.0" : mm(offset[axis]))}
          edit={(text) => setDraft({ ...draft, [axis]: text })}
          apply={apply}
          cancel={() => setDraft({})}
          step={(delta) => {
            if (x === null || y === null) return;
            move({ x, y, [axis]: (axis === "x" ? x : y) + delta });
            setDraft({});
          }}
        />
      ))}
      <button
        type="button"
        className={button + " w-full"}
        disabled={x === null || y === null || !Object.keys(draft).length}
        onClick={apply}
      >
        {relative ? "Move" : "Set position"}
      </button>
    </>
  );
}
export function Rotation({
  angle,
  rotate,
}: {
  angle: number;
  rotate: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [lastAngle, setLastAngle] = useState(angle);
  if (lastAngle !== angle) {
    setLastAngle(angle);
    setDraft(null);
  }
  const current = normalizeAngle(Math.round(angle * 10) / 10);
  const value = draft ?? current.toFixed(1);
  const n = parseTenths(value);
  function apply(delta = 0) {
    if (n !== null) {
      rotate(normalizeAngle((n + delta) / 10));
      setDraft(null);
    }
  }
  return (
    <div className={panel}>
      <h4 className="flex justify-between font-semibold border-b dark:border-gray-600 pb-1 mb-1.5">
        Rotate{" "}
        <output className="text-primary-600 dark:text-primary-400">
          {current.toFixed(1)}°
        </output>
      </h4>
      <div className="grid grid-cols-4 gap-1">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <button
            type="button"
            key={a}
            aria-pressed={a === current}
            className={
              button +
              " text-[11px] aria-pressed:bg-primary-600 aria-pressed:text-white"
            }
            onClick={() => {
              setDraft(null);
              rotate(a);
            }}
          >
            {a}°
          </button>
        ))}
      </div>
      <Entry
        label="°"
        value={value}
        edit={setDraft}
        step={apply}
        apply={() => apply()}
        cancel={() => setDraft(null)}
      />
      <button
        type="button"
        className={button + " w-full"}
        disabled={n === null || draft === null}
        onClick={() => apply()}
      >
        Set angle
      </button>
    </div>
  );
}

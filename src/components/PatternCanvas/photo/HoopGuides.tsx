import { Rect, Group } from "react-konva";

export function HoopGuides({
  opening,
  field,
}: {
  opening: number;
  field: number;
}) {
  const outer = opening * 5,
    inner = field * 5,
    margin = outer - inner;
  return (
    <Group listening={false}>
      {[
        [-outer, -outer, 2 * outer, margin],
        [-outer, inner, 2 * outer, margin],
        [-outer, -inner, margin, 2 * inner],
        [inner, -inner, margin, 2 * inner],
      ].map(([x, y, width, height], i) => (
        <Rect
          key={i}
          x={x}
          y={y}
          width={width}
          height={height}
          fill="rgba(8,16,30,.38)"
        />
      ))}
      {[outer, inner].map((r) => (
        <Group key={r}>
          <Rect
            x={-r}
            y={-r}
            width={2 * r}
            height={2 * r}
            stroke="#071626"
            opacity={0.85}
            strokeWidth={4}
            strokeScaleEnabled={false}
          />
          <Rect
            x={-r}
            y={-r}
            width={2 * r}
            height={2 * r}
            stroke={r === outer ? "#38bdf8" : "#34d399"}
            strokeWidth={2}
            strokeScaleEnabled={false}
          />
        </Group>
      ))}
    </Group>
  );
}

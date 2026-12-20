import { Rect, Group } from "react-konva";

export function HoopGuides() {
  return (
    <Group listening={false}>
      {[
        [-650, -650, 1300, 150],
        [-650, 500, 1300, 150],
        [-650, -500, 150, 1000],
        [500, -500, 150, 1000],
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
      {[650, 500].map((r) => (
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
            stroke={r === 650 ? "#38bdf8" : "#34d399"}
            strokeWidth={2}
            strokeScaleEnabled={false}
          />
        </Group>
      ))}
    </Group>
  );
}

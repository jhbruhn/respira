export function Placement({ fits }: { fits: boolean }) {
  return (
    <div className="flex gap-3 items-center flex-wrap">
      <span>
        <b style={{ color: "#38bdf8" }}>━</b> Opening 130 × 130 mm
      </span>
      <span>
        <b style={{ color: "#10b981" }}>━</b> Field 100 × 100 mm
      </span>
      <span role="status">
        <b style={{ color: fits ? "#f59e0b" : "#ef4444" }}>┄</b>{" "}
        {fits ? "PES bounds" : "PES outside field"}
      </span>
    </div>
  );
}

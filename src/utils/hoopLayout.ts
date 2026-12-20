type Bounds = { minX: number; maxX: number; minY: number; maxY: number };
type Offset = { x: number; y: number };

// Reproduce the integer translation sent to PP1. An asymmetric design's
// original PES origin can be far from the centre of its stitched bounds.
export function fitsLayout(bounds: Bounds, offset: Offset, field: number) {
  const { minX, maxX, minY, maxY } = bounds;
  const dx = Math.round(offset.x - (minX + maxX) / 2);
  const dy = Math.round(offset.y - (minY + maxY) / 2);
  const half = field * 5;
  return (
    minX <= maxX &&
    minY <= maxY &&
    minX + dx >= -half &&
    maxX + dx <= half &&
    minY + dy >= -half &&
    maxY + dy <= half
  );
}
export class HoopLimitError extends Error {}
export function checkLayout(bounds: Bounds, offset: Offset, field: number) {
  if (!fitsLayout(bounds, offset, field))
    throw new HoopLimitError(
      `Final stitches exceed the ${field} mm hoop. Move the pattern inward before uploading.`,
    );
}

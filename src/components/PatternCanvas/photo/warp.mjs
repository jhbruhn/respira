// Unit square to source photograph. Screen coordinates, clockwise from top left.
export function projection(points) {
  if (points.length !== 4 || !points.flat().every(Number.isFinite))
    throw Error("Four points required");
  for (let i = 0; i < 4; i++) {
    const [x, y] = points[i],
      [u, v] = points[(i + 1) % 4],
      [w, z] = points[(i + 2) % 4];
    if ((u - x) * (z - y) - (v - y) * (w - x) < 16)
      throw Error("Invalid quadrilateral");
  }
  const [[x, y], [a, b], [c, d], [e, f]] = points;
  const dx = x - a + c - e,
    dy = y - b + d - f;
  const det = (a - c) * (f - d) - (e - c) * (b - d);
  const g = (dx * (f - d) - dy * (e - c)) / det;
  const h = ((a - c) * dy - (b - d) * dx) / det;
  return (u, v) => [
    (x + (a - x + g * a) * u + (e - x + h * e) * v) / (1 + g * u + h * v),
    (y + (b - y + g * b) * u + (f - y + h * f) * v) / (1 + g * u + h * v),
  ];
}
export function rectify(source, output, points) {
  const map = projection(points);
  const { width: w, height: h } = source;
  const pixels = source.getContext("2d").getImageData(0, 0, w, h).data;
  const ctx = output.getContext("2d"),
    n = output.width;
  const result = ctx.createImageData(n, n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [x, y] = map((i + 0.5) / n, (j + 0.5) / n);
      const a =
        4 *
        (Math.min(h - 1, Math.max(0, Math.floor(y))) * w +
          Math.min(w - 1, Math.max(0, Math.floor(x))));
      result.data.set(pixels.subarray(a, a + 4), 4 * (j * n + i));
    }
  ctx.putImageData(result, 0, 0);
}

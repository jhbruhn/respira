import { projection } from "./warp.mjs";

// Bright connected components with a dark core and a nested white pattern.
export function locate({ data, width: w, height: h }) {
  const n = w * h,
    gray = new Uint8Array(n),
    q = new Int32Array(n),
    found = [];
  for (let i = 0; i < n; i++)
    gray[i] = (data[i * 4] + 2 * data[i * 4 + 1] + data[i * 4 + 2]) >> 2;
  for (const t of [120, 100, 150, 80, 180, 65]) {
    const mask = gray.map((y) => +(y >= t));
    for (let i = 0; i < n; i++) {
      if (!mask[i]) continue;
      let a = w,
        b = h,
        c = 0,
        d = 0,
        k = 1,
        sx = 0,
        sy = 0;
      mask[i] = 0;
      q[0] = i;
      for (let j = 0; j < k; j++) {
        const p = q[j],
          x = p % w,
          y = (p / w) | 0;
        a = Math.min(a, x);
        b = Math.min(b, y);
        c = Math.max(c, x);
        d = Math.max(d, y);
        sx += x;
        sy += y;
        if (mask[p - 1]) {
          q[k++] = p - 1;
          mask[p - 1] = 0;
        }
        if (mask[p + 1]) {
          q[k++] = p + 1;
          mask[p + 1] = 0;
        }
        if (mask[p - w]) {
          q[k++] = p - w;
          mask[p - w] = 0;
        }
        if (mask[p + w]) {
          q[k++] = p + w;
          mask[p + w] = 0;
        }
      }
      const W = c - a + 1,
        H = d - b + 1,
        r = Math.max(W, H),
        x = sx / k,
        y = sy / k;
      if (
        k < 95 ||
        r > Math.max(w, h) * 0.15 ||
        Math.min(W, H) < 15 ||
        r > 2.3 * Math.min(W, H) ||
        k < 0.13 * W * H ||
        k > 0.62 * W * H ||
        Math.hypot(x - (a + c) / 2, y - (b + d) / 2) > 0.07 * r
      )
        continue;
      let bright = 0,
        dark = 0,
        total = 0;
      for (let v = Math.round(y - H * 0.22); v <= y + H * 0.22; v++)
        for (let u = Math.round(x - W * 0.22); u <= x + W * 0.22; u++) {
          const g = gray[v * w + u];
          bright += g >= t;
          dark += g < t - 20;
          total++;
        }
      if (bright < total * 0.07 || dark < total * 0.36) continue;
      const near = found.find((o) => Math.hypot(o.x - x, o.y - y) < 0.15 * r);
      if (near) {
        near.x += (x - near.x) / (near.count + 1);
        near.y += (y - near.y) / ++near.count;
        continue;
      }
      found.push({ x, y, r, count: 1 });
    }
  }
  return found
    .filter((o) => o.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 14);
}

// Map the plane of the markers and then translate along its normal to the cloth.
export function camera(
  points,
  w,
  h,
  A = 36,
  B = 78,
  focal = 0.72,
  depth = 8.9,
) {
  const map = projection(points),
    f = focal * Math.max(w, h);
  const uv = (x, y) => [
    (x * (A + B) + y * (B - A)) / (2 * (A * A + B * B)) + 0.5,
    (x * (A - B) + y * (A + B)) / (2 * (A * A + B * B)) + 0.5,
  ];
  const [x0, y0] = map(0.5, 0.5);
  function axis(x, y) {
    const [a, b] = map(...uv(x, y)),
      [c, d] = map(...uv(-x, -y));
    const g =
      (Math.hypot(x0 - c, y0 - d) - Math.hypot(a - x0, b - y0)) /
      Math.hypot(a - c, b - d);
    return [
      (a - x0 + g * (a - w / 2)) / 50,
      (b - y0 + g * (b - h / 2)) / 50,
      (g * f) / 50,
    ];
  }
  const [a, b, c] = axis(50, 0),
    [d, e, g] = axis(0, 50);
  const scale = Math.sqrt((a * a + b * b + c * c + d * d + e * e + g * g) / 2);
  const nx = (b * g - c * e) / scale,
    ny = (c * d - a * g) / scale,
    nz = (a * e - d * b) / scale;

  function at(x, y, z = depth) {
    const k = 1 + (x * c + y * g + z * nz) / f;
    return [
      w / 2 + (x0 - w / 2 + x * a + y * d + z * nx) / k,
      h / 2 + (y0 - h / 2 + x * b + y * e + z * ny) / k,
    ];
  }
  return {
    at,
    scale,
    cos: nz / scale,
    skew:
      Math.hypot(
        a * d + b * e + c * g,
        (a * a + b * b + c * c - d * d - e * e - g * g) / 2,
      ) /
      scale ** 2,
  };
}

// mm from the centre to the top marker (-a, -b). The MFP70 offsets
// use the measured 95.5 mm opening, 9 mm inset and 4 mm gap (PR #95).
// Depth is an estimate used only to search for the actual inner edges.
const large = {
  field: 100,
  opening: 130,
  a: 36,
  b: 78,
  height: 8.9,
  templates: [
    [18, 20, 27, 28, 44, 45],
    [18, 19, 35, 36, 43, 45],
  ],
};
const small = {
  field: 70,
  opening: 95.5,
  a: 32.95,
  b: 57.55,
  height: 8.9,
  templates: [[18, 19, 29, 35, 36, 42, 44, 45]],
};
function score(img, p, profile) {
  const { width: w, height: h, data } = img;
  const { a: A, b: B, templates } = profile;
  const cam = camera(p, w, h, A, B);
  if (cam.skew > 0.21 || cam.cos < 0.58 || cam.scale < 2.35) return;
  function sample(x, y) {
    const [u, v] = cam.at(x, y, 0);
    return 4 * (Math.floor(u) + Math.floor(v) * w);
  }
  const centers = [];
  let sum = 0;
  for (let j = 0; j < 4; j++) {
    const [u, v] = [
      [-A, -B],
      [B, -A],
      [A, B],
      [-B, A],
    ][j];
    const cells = [];
    for (let row = 0; row < 8; row++)
      for (let col = 0; col < 8; col++) {
        let x = (col - 3.5) * (11.6 / 8),
          y = (row - 3.5) * (11.6 / 8);
        for (let z = 0; z < j; z++)
          [x, y] = profile === small ? [-y, x] : [y, -x];
        const bit =
          !col ||
          !row ||
          row === 7 ||
          col === 7 ||
          templates[j % templates.length].includes(8 * row + col);
        cells.push([x, y, bit]);
      }
    const lightCount = 28 + templates[0].length;
    let best = -Infinity,
      tx = 0,
      ty = 0;
    for (let a = -4; a <= 4; a++)
      for (let b = -4; b <= 4; b++) {
        let L = 0,
          D = 0;
        const vals = cells.map(([x, y, bit]) => {
          const k = sample(u + x + a * 0.32, v + y + b * 0.32);
          const l = (data[k] + 2 * data[k + 1] + data[k + 2]) / 4;
          if (bit) L += l / lightCount;
          else D += l / (64 - lightCount);
          return l;
        });
        const match = vals.filter(
          (l, i) => l > (L + D) / 2 === cells[i][2],
        ).length;
        const value = match + (L - D) / 22 - 0.14 * (a * a + b * b);
        if (match >= 53 && L - D > 35 && value > best) {
          best = value;
          tx = a * 0.32;
          ty = b * 0.32;
        }
      }
    if (!Number.isFinite(best)) return;
    centers.push(cam.at(u + tx, v + ty, 0));
    sum += best;
  }
  return { quality: sum, markers: centers, profile };
}
export function detect(img) {
  const candidates = locate(img),
    n = candidates.length;
  let best;
  const scores = new Map();
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++) {
          const group = [a, b, c, d].map((i) => candidates[i]);
          const x = group.reduce((s, o) => s + o.x, 0) / 4,
            y = group.reduce((s, o) => s + o.y, 0) / 4;
          const p = group
            .sort(
              (i, j) =>
                Math.atan2(i.y - y, i.x - x) - Math.atan2(j.y - y, j.x - x),
            )
            .map((o) => [o.x + 0.5, o.y + 0.5]);
          const lengths = p.map(
            ([u, v], i) => Math.hypot(u - x, v - y) / group[i].r,
          );
          if (Math.min(...lengths) < 3.2 || Math.max(...lengths) > 11) continue;
          for (let i = 0; i < 4; i++) {
            for (const profile of [large, small]) {
              let quality;
              try {
                quality = score(img, p, profile);
              } catch {
                continue;
              }
              if (!quality) continue;
              scores.set(
                profile,
                Math.max(scores.get(profile) ?? 0, quality.quality),
              );
              if (!best || quality.quality > best.quality) best = quality;
            }
            p.push(p.shift());
          }
        }
  if (!best)
    throw Error("Show all four markers and take a sharp photo from above.");
  const profile = best.profile;
  // Reject ambiguous profiles instead of defaulting to the larger field.
  if (best.quality - (scores.get(profile === small ? large : small) ?? 0) < 8)
    throw Error(
      "Hoop size is ambiguous. Retake a closer photo with all four markers visible.",
    );
  const options = best.markers
    .map((_, i) => {
      const markers = best.markers.slice(i).concat(best.markers.slice(0, i));
      return { ...mount(img, markers, profile), markers };
    })
    .sort((a, b) => b.value - a.value);
  // Reject warm textile patterns that can imitate a pair of metal studs.
  const probe = camera(
    options[0].markers,
    img.width,
    img.height,
    profile.a,
    profile.b,
  );
  let neutral = 0;
  for (const x of [-21, -17, -13, 13, 17, 21])
    for (let y = -122; y <= -108; y++) {
      const [u, v] = probe.at(x, y, 0);
      if (u < 0 || v < 0 || u >= img.width || v >= img.height) continue;
      const k = 4 * (Math.floor(u) + Math.floor(v) * img.width);
      if (img.data[k + 2] >= img.data[k] - 12 && img.data[k + 1] > 60)
        neutral++;
    }
  const hasMount =
    neutral >= 9 &&
    options[0].value >= 29 &&
    options[0].value - options[1].value >= 13;
  const top = hasMount
    ? options[0]
    : frameUp(options, img.width, img.height, profile);
  best = {
    ...best,
    markers: top.markers,
    pins: hasMount ? top.pins : undefined,
    orientation: hasMount ? "mount" : "frame",
  };
  return {
    ...best,
    field: profile.field,
    ...geometry(img, best.markers, profile),
  };
}

// Score the two circular studs of the fixed carriage. Coordinates in mm.
export function mount(img, markers, profile = large) {
  const { width: w, height: h, data } = img;
  const cam = camera(markers, w, h, profile.a, profile.b);
  function gray(x, y) {
    const [u, v] = cam.at(x, y, 0);
    if (u < 0 || u >= w || v < 0 || v >= h) return NaN;
    const i = 4 * (Math.floor(u) + Math.floor(v) * w);
    return (data[i] + 2 * data[i + 1] + data[i + 2]) / 4;
  }
  const directions = Array.from({ length: 24 }, (_, j) => [
    Math.cos((j * Math.PI) / 12),
    Math.sin((j * Math.PI) / 12),
  ]);
  function stud(x, y) {
    let best = 0;
    for (const r of [3.2, 3.8, 4.4, 5]) {
      let score = 0;
      for (const [a, b] of directions) {
        const sample = (t) => gray(x + a * t, y + b * t);
        const diff = Math.abs(sample(r - 1) - sample(r + 0.6));
        const edge = Math.abs(
          sample(r - 1.6) + sample(r + 1.6) - 2 * sample(r),
        );
        score += Math.min(85, Math.max(diff, edge * 0.65));
      }
      if (score / 24 > best) best = score / 24;
    }
    return best;
  }
  const sides = [-1, 1].map((side) => {
    const list = [];
    for (let x = 12; x <= 24; x++)
      for (let y = -125; y <= -110; y++) {
        const value = stud(side * x, y);
        list.push({ x: side * x, y, value });
      }
    return list;
  });
  let result = { value: 0 };
  for (const a of sides[0])
    for (const b of sides[1]) {
      const value =
        (a.value + b.value) * 0.32 +
        Math.min(a.value, b.value) * 0.36 -
        1.8 * Math.abs(b.x - a.x - 36) -
        2 * Math.abs(a.y - b.y) -
        0.7 * Math.abs(a.x + b.x - 2);
      if (value > result.value)
        result = {
          value,
          pins: [cam.at(a.x, a.y, 0), cam.at(b.x, b.y, 0)],
          a,
          b,
        };
    }
  return result;
}

// When the carriage is obscured, the operator photographs its side up.
// Use the projected axes, since the four codes are offset from side midpoints.
export function frameUp(options, w, h, profile = large) {
  const limit = (Math.PI * 36) / 180;
  const aligned = options.filter(({ markers }) => {
    const { at } = camera(markers, w, h, profile.a, profile.b);
    const [x, y] = at(0, 0, 0),
      [u, v] = at(0, -60, 0);
    const [l, t] = at(-50, 0, 0),
      [r, b] = at(50, 0, 0);
    return (
      Math.abs(Math.atan2(u - x, y - v)) <= limit &&
      Math.abs(Math.atan2(b - t, r - l)) <= limit
    );
  });
  if (aligned.length !== 1)
    throw Error("Align the mounting side with the top of the photo.");
  return aligned[0];
}

export function geometry(img, markers, profile = large) {
  const { width: w, height: h, data } = img;
  const cam = camera(markers, w, h, profile.a, profile.b, 0.74, profile.height);
  const half = profile.opening / 2;
  const failure = new Error(
    "The inner edges are unclear. Try even lighting and smooth out folds.",
  );
  const fail = () => {
    throw failure;
  };
  const median = (a) =>
    a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  function light(x, y) {
    const [u, v] = cam.at(x, y);
    const a = Math.floor(u - 0.5),
      b = Math.floor(v - 0.5),
      dx = u - 0.5 - a,
      dy = v - 0.5 - b;
    if (a < 0 || b < 0 || a >= w - 1 || b >= h - 1) return NaN;
    const i = 4 * (b * w + a);
    const g = (k) => (data[k] + 2 * data[k + 1] + data[k + 2]) * 0.25;
    return (
      (1 - dy) * ((1 - dx) * g(i) + dx * g(i + 4)) +
      dy * ((1 - dx) * g(i + 4 * w) + dx * g(i + 4 * w + 4))
    );
  }
  function line(side, mode) {
    const hits = [];
    for (let index = -52; index <= 52; index++) {
      const t = (index * half) / 65;
      const l = (z) =>
        side === 0
          ? light(t, -z)
          : side === 1
            ? light(z, t)
            : side === 2
              ? light(t, z)
              : light(-z, t);
      let score = 0,
        z0;
      if (mode === "soft") {
        const curve = [];
        for (let j = -64; j <= 64; j++) {
          let sum = 0;
          const z = half + j / 10;
          for (let k = -3; k <= 3; k++) {
            const u = t + k;
            sum +=
              side === 0
                ? light(u, -z)
                : side === 1
                  ? light(z, u)
                  : side === 2
                    ? light(u, z)
                    : light(-z, u);
          }
          curve.push(sum / 7);
        }
        const val = (j) => curve[64 + j];
        const low = Math.min(...curve.slice(34, 95));
        if (val(-49) - low < 21) continue;
        const cut = low + 0.3 * (val(-49) - low);
        for (let j = -40; j <= 30; j++) {
          if (val(j - 1) >= cut && val(j + 1) < cut && val(j + 7) < cut) {
            hits.push([t, half + j / 10]);
            break;
          }
        }
        continue;
      }
      if (mode === "rim") {
        // Dark fabric: locate the onset of the rise from the contact shadow
        // to the illuminated inner wall, before the specular crest.
        let low = Infinity,
          high = -Infinity;
        for (let j = -35; j <= 45; j++) {
          const v = l(half + j / 10);
          if (j <= 16) low = Math.min(low, v);
          if (j >= 12) high = Math.max(high, v);
        }
        if (!Number.isFinite(high - low) || high - low < 32 || low > 90)
          continue;
        const cut = low + 0.23 * (high - low);
        for (let j = -26; j <= 28; j++) {
          const z = half + j / 10;
          if (
            l(z - 0.3) < cut &&
            l(z + 0.3) >= cut &&
            l(z + 1.1) > cut + 5 &&
            l(z + 1.6) > cut
          ) {
            hits.push([t, z + 0.3]);
            break;
          }
        }
        continue;
      }
      for (let j = -50; j <= 50; j++) {
        const z = half + j / 10;
        const g = l(z - 0.42) - l(z + 0.42);
        if (g > score && l(z - 1.3) - l(z + 1.3) > 28) {
          score = g;
          z0 = z;
        }
      }
      if (score < 24) continue;
      let mass = 0,
        pos = 0;
      for (let j = -7; j <= 7; j++) {
        const z = z0 + j / 10,
          v = Math.max(0, l(z - 0.13) - l(z + 0.13));
        mass += v;
        pos += v * z;
      }
      if (mass > 0) hits.push([t, pos / mass]);
    }
    if (hits.length < 60) fail();
    // Median slope rejects seams and highlights. Refit on consistent samples.
    const slopes = [];
    for (const [a, b] of hits)
      for (const [x, y] of hits)
        if (x - a >= (30 * half) / 65) slopes.push((y - b) / (x - a));
    let m = median(slopes),
      q = median(hits.map(([x, y]) => y - m * x));
    let good;
    for (const tol of [0.85, 0.55]) {
      good = hits.filter(([x, y]) => Math.abs(y - m * x - q) < tol);
      if (
        good.length < 60 ||
        good[0][0] > (-30 * half) / 65 ||
        good.at(-1)[0] < (30 * half) / 65
      )
        fail();
      const X = mean(good.map((p) => p[0])),
        Y = mean(good.map((p) => p[1]));
      m =
        mean(good.map(([x, y]) => (x - X) * (y - Y))) /
        mean(good.map(([x]) => (x - X) ** 2));
      q = Y - m * X;
    }
    if (Math.abs(m) > 0.06 || Math.abs(q - half) > 3.5) fail();
    const sign = side === 0 || side === 3 ? -1 : 1;
    return { m: m * sign, q: q * sign, count: good.length, mode };
  }
  const lines = [0, 1, 2, 3].map((side) => {
    const inside = median(
      Array.from({ length: 61 }, (_, i) => {
        const u = i - 30,
          z = half - 5;
        return side === 0
          ? light(u, -z)
          : side === 1
            ? light(z, u)
            : side === 2
              ? light(u, z)
              : light(-z, u);
      }),
    );
    for (const mode of inside < 62
      ? ["rim", "normal", "soft"]
      : ["normal", "soft", "rim"]) {
      try {
        return line(side, mode);
      } catch (e) {
        if (e !== failure) throw e;
      }
    }
    fail();
  });
  const [top, right, bottom, left] = lines;
  function corner(row, col) {
    const x = (col.q + col.m * row.q) / (1 - col.m * row.m);
    return cam.at(x, row.q + row.m * x);
  }
  const opening = [
    corner(top, left),
    corner(top, right),
    corner(bottom, right),
    corner(bottom, left),
  ];
  const map = projection(opening);
  const at = (x, y) =>
    map(0.5 + x / profile.opening, 0.5 + y / profile.opening);
  const r = profile.field / 2;
  const corners = [at(-r, -r), at(r, -r), at(r, r), at(-r, r)];
  if (opening.some(([x, y]) => !(x >= 0 && y >= 0 && x < w && y < h))) fail();
  return { corners, opening, lines, at, skew: cam.skew, cos: cam.cos };
}

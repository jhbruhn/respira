import { detect } from "./detect.mjs";
import { rectify } from "./warp.mjs";

self.onmessage = async ({ data: file }: MessageEvent<Blob>) => {
  try {
    const bitmap = await createImageBitmap(file);
    const k = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * k),
      h = Math.round(bitmap.height * k);
    const raw = new OffscreenCanvas(w, h);
    const ctx = raw.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const { field, markers, opening, corners, orientation, cos, skew, lines } =
      detect(ctx.getImageData(0, 0, w, h));
    const side = field === 70 ? 955 : 1300;
    const output = new OffscreenCanvas(side, side);
    rectify(raw, output, opening);
    ctx.lineWidth = Math.max(2, w / 420);
    ctx.strokeStyle = "#00ffd9";
    for (const [x, y] of markers) {
      ctx.beginPath();
      ctx.arc(x, y, w * 0.022, 0, Math.PI * 2);
      ctx.stroke();
    }
    function outline(points: [number, number][], color: string) {
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    ctx.setLineDash([12, 9]);
    outline(opening, "#008aff");
    ctx.setLineDash([]);
    outline(corners, "#ff5722");
    ctx.strokeStyle = "#52ff50";
    ctx.lineWidth *= 2;
    ctx.beginPath();
    ctx.moveTo(...corners[0]);
    ctx.lineTo(...corners[1]);
    ctx.stroke();
    const warnings = [];
    if (orientation === "frame")
      warnings.push("Mount hidden. The top of the photo was used.");
    if (cos < 0.96 || skew > 0.065)
      warnings.push("Angled view. A straight overhead photo is more accurate.");
    if (lines.some((l) => l.mode !== "normal"))
      warnings.push("Low contrast. Check all four edges.");
    self.postMessage({
      field,
      image: output.transferToImageBitmap(),
      preview: await raw.convertToBlob({ type: "image/jpeg", quality: 0.9 }),
      warnings,
    });
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error
          ? error.message
          : "Unable to process this photo.",
    });
  }
};

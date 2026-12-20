type Point = [number, number];
export function detect(img: ImageData): {
  markers: Point[];
  corners: Point[];
  opening: Point[];
  orientation: "frame" | "mount";
  cos: number;
  skew: number;
  lines: { mode: string }[];
};

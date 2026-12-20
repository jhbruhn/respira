type Point = [number, number];
export function detect(img: ImageData): {
  field: 70 | 100;
  markers: Point[];
  corners: Point[];
  opening: Point[];
  orientation: "frame" | "mount";
  cos: number;
  skew: number;
  lines: { mode: string }[];
};

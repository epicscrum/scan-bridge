import type { FiducialQuad, Point2D } from "./types.js";

/** 3x3 homography matrix in row-major order (9 elements, h[8] = 1). */
export type HomographyMatrix = readonly [
  number, number, number,
  number, number, number,
  number, number, number,
];

function solveLinear8(A: number[][], b: number[]): number[] {
  const n = 8;
  const aug = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivot][col])) pivot = r;
    }
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const div = aug[col][col];
    if (Math.abs(div) < 1e-12) throw new Error("Degenerate homography quad");
    for (let j = col; j <= n; j++) aug[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let j = col; j <= n; j++) aug[r][j] -= factor * aug[col][j];
    }
  }
  return aug.map((row) => row[n]);
}

/** Computes a 4-point projective homography mapping `src` quad -> `dst` quad. */
export function computeHomographyMatrix(src: FiducialQuad, dst: FiducialQuad): HomographyMatrix {
  const pairs: Array<[Point2D, Point2D]> = [
    [src.TL, dst.TL],
    [src.TR, dst.TR],
    [src.BR, dst.BR],
    [src.BL, dst.BL],
  ];
  const A: number[][] = [];
  const b: number[] = [];
  for (const [s, d] of pairs) {
    A.push([s.x, s.y, 1, 0, 0, 0, -d.x * s.x, -d.x * s.y]);
    b.push(d.x);
    A.push([0, 0, 0, s.x, s.y, 1, -d.y * s.x, -d.y * s.y]);
    b.push(d.y);
  }
  const [h0, h1, h2, h3, h4, h5, h6, h7] = solveLinear8(A, b);
  return [h0, h1, h2, h3, h4, h5, h6, h7, 1];
}

export function projectPoint(H: HomographyMatrix, p: Point2D): Point2D {
  const w = H[6] * p.x + H[7] * p.y + H[8];
  if (Math.abs(w) < 1e-12) throw new Error("Point projects to infinity");
  return {
    x: (H[0] * p.x + H[1] * p.y + H[2]) / w,
    y: (H[3] * p.x + H[4] * p.y + H[5]) / w,
  };
}

/** Returns true when two consecutive fiducial quads are within `maxDeltaPx` across all 4 corners. */
export function areCornersLocked(
  prev: FiducialQuad,
  next: FiducialQuad,
  maxDeltaPx = 4
): boolean {
  const corners: Array<keyof FiducialQuad> = ["TL", "TR", "BR", "BL"];
  return corners.every(
    (k) => Math.hypot(prev[k].x - next[k].x, prev[k].y - next[k].y) <= maxDeltaPx
  );
}

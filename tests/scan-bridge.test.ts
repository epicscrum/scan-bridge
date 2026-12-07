import { describe, expect, it } from "vitest";
import {
  A4_MAT_SPEC,
  HotFolderAdapter,
  areCornersLocked,
  computeHomographyMatrix,
  projectPoint,
  type FiducialQuad,
} from "../src/index.js";

describe("@epicscrum/scan-bridge", () => {
  it("computes 4-point projective homography accurately", () => {
    const tilted: FiducialQuad = {
      TL: { x: 120, y: 80 },
      TR: { x: 520, y: 100 },
      BR: { x: 560, y: 740 },
      BL: { x: 80, y: 720 },
    };
    const rect: FiducialQuad = {
      TL: { x: 0, y: 0 },
      TR: { x: 210, y: 0 },
      BR: { x: 210, y: 297 },
      BL: { x: 0, y: 297 },
    };

    const H = computeHomographyMatrix(tilted, rect);
    const mappedTR = projectPoint(H, tilted.TR);
    const mappedBL = projectPoint(H, tilted.BL);
    expect(mappedTR.x).toBeCloseTo(210, 4);
    expect(mappedTR.y).toBeCloseTo(0, 4);
    expect(mappedBL.x).toBeCloseTo(0, 4);
    expect(mappedBL.y).toBeCloseTo(297, 4);
    expect(A4_MAT_SPEC.outerWidthMm).toBe(330);
  });

  it("detects stable corner lock within tolerance", () => {
    const q1: FiducialQuad = {
      TL: { x: 10, y: 10 },
      TR: { x: 110, y: 10 },
      BR: { x: 110, y: 210 },
      BL: { x: 10, y: 210 },
    };
    const q2: FiducialQuad = {
      TL: { x: 11, y: 11 },
      TR: { x: 109, y: 11 },
      BR: { x: 111, y: 209 },
      BL: { x: 11, y: 210 },
    };
    expect(areCornersLocked(q1, q2, 4)).toBe(true);
  });

  it("deduplicates files across HotFolderAdapter polls", async () => {
    const received: string[] = [];
    const adapter = new HotFolderAdapter({
      directory: {
        async *entries() {
          yield [
            "receipt-001.jpg",
            {
              kind: "file",
              name: "receipt-001.jpg",
              getFile: async () => ({
                name: "receipt-001.jpg",
                type: "image/jpeg",
                arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
              }),
            },
          ];
          yield ["notes.txt", { kind: "file", name: "notes.txt" }];
        },
      },
      onFile: (res) => {
        received.push(res.fileName);
      },
    });

    expect(await adapter.pollOnce()).toBe(1);
    expect(await adapter.pollOnce()).toBe(0);
    expect(received).toEqual(["receipt-001.jpg"]);
  });
});

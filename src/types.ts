export type CornerId = "TL" | "TR" | "BR" | "BL";

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface FiducialQuad {
  readonly TL: Point2D;
  readonly TR: Point2D;
  readonly BR: Point2D;
  readonly BL: Point2D;
}

export const A4_MAT_SPEC = {
  outerWidthMm: 330,
  outerHeightMm: 240,
  activeA4WidthMm: 210,
  activeA4HeightMm: 297,
  markerSizeMm: 15,
  targetSurfaceReflectancePct: 18,
} as const;

export interface ScanBridgeCaptureResult {
  readonly fileName: string;
  readonly mimeType: string;
  readonly bytes: Uint8Array;
  readonly source: "desktop-webcam" | "mobile-field-mat" | "hot-folder";
  readonly capturedAt: string;
}

export interface ScanBridgeAdapter {
  start(): Promise<void>;
  stop(): void;
}

import type { ScanBridgeAdapter } from "../types.js";

export interface DesktopWebcamOptions {
  readonly idealWidth?: number;
  readonly idealHeight?: number;
  readonly onStream?: (stream: MediaStream) => void;
  readonly onError?: (err: Error) => void;
}

/** Option 1 Desk Rig UVC adapter (2K/4K autofocus webcam via `getUserMedia`). */
export class DesktopWebcamAdapter implements ScanBridgeAdapter {
  private stream: MediaStream | null = null;
  private readonly options: DesktopWebcamOptions;

  constructor(options: DesktopWebcamOptions = {}) {
    this.options = options;
  }

  async start(): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("MediaDevices.getUserMedia is unavailable in this environment.");
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: this.options.idealWidth ?? 2560 },
          height: { ideal: this.options.idealHeight ?? 1440 },
        },
        audio: false,
      });
      this.options.onStream?.(this.stream);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.options.onError?.(error);
      throw error;
    }
  }

  stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }
}

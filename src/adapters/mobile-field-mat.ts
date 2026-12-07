import type { ScanBridgeAdapter } from "../types.js";

export interface MobileFieldMatOptions {
  readonly onStream?: (stream: MediaStream) => void;
  readonly onError?: (err: Error) => void;
}

/** Mobile Browser / PWA rear-camera adapter for the Two-Part A4 Field Mat. */
export class MobileFieldMatAdapter implements ScanBridgeAdapter {
  private stream: MediaStream | null = null;
  private readonly options: MobileFieldMatOptions;

  constructor(options: MobileFieldMatOptions = {}) {
    this.options = options;
  }

  triggerLockHaptic(durationMs = 30): boolean {
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
      return false;
    }
    return navigator.vibrate(durationMs);
  }

  async start(): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("MediaDevices.getUserMedia is unavailable in this environment.");
    }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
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

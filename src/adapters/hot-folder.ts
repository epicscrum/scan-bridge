import type { ScanBridgeAdapter, ScanBridgeCaptureResult } from "../types.js";

const ACCEPTED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "pdf"]);

export interface HotFolderFileHandleLike {
  readonly kind: "file" | "directory";
  readonly name: string;
  getFile?(): Promise<{ name: string; type: string; arrayBuffer(): Promise<ArrayBuffer> }>;
}

export interface HotFolderDirectoryLike {
  entries(): AsyncIterable<[string, HotFolderFileHandleLike]>;
  getDirectoryHandle?(name: string, options?: { create?: boolean }): Promise<unknown>;
  removeEntry?(name: string): Promise<void>;
}

export interface HotFolderAdapterOptions {
  readonly directory: HotFolderDirectoryLike;
  readonly pollIntervalMs?: number;
  readonly onFile: (result: ScanBridgeCaptureResult) => Promise<void> | void;
}

/** Office Tier adapter polling a flatbed scanner inbox folder via File System Access API. */
export class HotFolderAdapter implements ScanBridgeAdapter {
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly seen = new Set<string>();
  private readonly options: HotFolderAdapterOptions;

  constructor(options: HotFolderAdapterOptions) {
    this.options = options;
  }

  async pollOnce(): Promise<number> {
    let processed = 0;
    for await (const [name, handle] of this.options.directory.entries()) {
      if (handle.kind !== "file" || this.seen.has(name)) continue;
      const ext = name.split(".").pop()?.toLowerCase() ?? "";
      if (!ACCEPTED_EXTENSIONS.has(ext) || !handle.getFile) continue;

      this.seen.add(name);
      const file = await handle.getFile();
      const bytes = new Uint8Array(await file.arrayBuffer());
      await this.options.onFile({
        fileName: file.name,
        mimeType: file.type || (ext === "pdf" ? "application/pdf" : `image/${ext === "jpg" ? "jpeg" : ext}`),
        bytes,
        source: "hot-folder",
        capturedAt: new Date().toISOString(),
      });
      processed += 1;
    }
    return processed;
  }

  async start(): Promise<void> {
    await this.pollOnce();
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, this.options.pollIntervalMs ?? 2000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

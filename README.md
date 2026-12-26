# @epicscrum/scan-bridge

Physical document capture bridge: three capture adapters
(`DesktopWebcamAdapter`, `MobileFieldMatAdapter`, `HotFolderAdapter`) plus a small
(`<5KB`) 4-point homography math module, feeding `@epicscrum/document-capture`.

This package normalizes three physical capture paths into a single
`ScanBridgeAdapter` interface (`start()` / `stop()`) and a common
`ScanBridgeCaptureResult` shape, so downstream code doesn't need to branch on
capture source:

- **Desktop webcam** — a 2K/4K autofocus UVC webcam via `navigator.mediaDevices.getUserMedia`.
- **Mobile field mat** — a phone/PWA rear camera aimed at a two-part A4 fiducial mat,
  with haptic feedback when corners lock.
- **Hot folder** — a flatbed scanner's output directory, polled via the File System
  Access API.

The homography module (`computeHomographyMatrix`, `projectPoint`,
`areCornersLocked`) solves the 4-point projective transform needed to
de-skew a photographed page once its four fiducial corners are detected.

## Status

> **Scaffolded / unpublished.** This package has been built and tagged
> (`1.0.0`, `1.0.1`) in this repository but has not yet been published to the
> npm registry. Before depending on it, check current publication status in
> the EpicScrum ecosystem package-selection guide:
> https://github.com/epicscrum/EpicScrum/blob/main/docs/package-selection-guide.md

## Install

Once published, pin an exact version — do not use a caret/tilde range:

```sh
npm install @epicscrum/scan-bridge@1.0.1 --save-exact
```

Requires Node.js `>=20.0.0`. Ships ESM (`dist/esm`) and CJS (`dist/cjs`) builds
with bundled type declarations (`dist/types`).

## API

All exports below come from `src/index.ts` and are re-exported from the
package root (`@epicscrum/scan-bridge`).

### Types (`src/types.ts`)

- `CornerId` — `"TL" | "TR" | "BR" | "BL"`.
- `Point2D` — `{ readonly x: number; readonly y: number }`.
- `FiducialQuad` — the four corners of a detected fiducial, keyed by `CornerId`:
  `{ TL, TR, BR, BL }`, each a `Point2D`.
- `A4_MAT_SPEC` — physical dimensions (mm) of the two-part A4 field mat:
  `outerWidthMm` (330), `outerHeightMm` (240), `activeA4WidthMm` (210),
  `activeA4HeightMm` (297), `markerSizeMm` (15), `targetSurfaceReflectancePct` (18).
- `ScanBridgeCaptureResult` — the common capture output shape:
  `{ fileName, mimeType, bytes: Uint8Array, source: "desktop-webcam" | "mobile-field-mat" | "hot-folder", capturedAt }`.
- `ScanBridgeAdapter` — the interface every adapter implements:
  `{ start(): Promise<void>; stop(): void }`.

### Homography (`src/homography.ts`)

- `type HomographyMatrix` — a 9-element row-major 3x3 matrix tuple (`h[8] = 1`).
- `computeHomographyMatrix(src: FiducialQuad, dst: FiducialQuad): HomographyMatrix` —
  solves the 4-point projective homography mapping the `src` quad onto the `dst`
  quad (Gaussian elimination over an 8x8 linear system). Throws `"Degenerate
  homography quad"` if the system is singular.
- `projectPoint(H: HomographyMatrix, p: Point2D): Point2D` — projects a point
  through a homography matrix. Throws `"Point projects to infinity"` if the
  homogeneous denominator is ~0.
- `areCornersLocked(prev: FiducialQuad, next: FiducialQuad, maxDeltaPx = 4): boolean` —
  true when all four corresponding corners of two consecutive fiducial quads are
  within `maxDeltaPx` of each other (used to detect a "locked" steady frame).

### `DesktopWebcamAdapter` (`src/adapters/desktop-webcam.ts`)

For the desk-rig option: a UVC webcam accessed via `getUserMedia`.

```ts
import { DesktopWebcamAdapter } from "@epicscrum/scan-bridge";

const adapter = new DesktopWebcamAdapter({
  idealWidth: 2560,   // default 2560
  idealHeight: 1440,  // default 1440
  onStream: (stream) => attachToVideoElement(stream),
  onError: (err) => console.error(err),
});

await adapter.start(); // requests getUserMedia, invokes onStream on success
adapter.stop();         // stops all MediaStream tracks
```

`DesktopWebcamOptions`: `{ idealWidth?, idealHeight?, onStream?: (stream: MediaStream) => void, onError?: (err: Error) => void }`.

Throws if `navigator.mediaDevices.getUserMedia` is unavailable in the current
environment (e.g. server-side or a non-secure context).

### `MobileFieldMatAdapter` (`src/adapters/mobile-field-mat.ts`)

For the mobile/PWA option: rear camera aimed at the two-part A4 field mat.

```ts
import { MobileFieldMatAdapter } from "@epicscrum/scan-bridge";

const adapter = new MobileFieldMatAdapter({
  onStream: (stream) => attachToVideoElement(stream),
  onError: (err) => console.error(err),
});

await adapter.start();                 // requests rear-facing ("environment") camera
adapter.triggerLockHaptic(30);         // vibrates the device for durationMs (default 30); returns false if unsupported
adapter.stop();
```

`MobileFieldMatOptions`: `{ onStream?: (stream: MediaStream) => void, onError?: (err: Error) => void }`.

### `HotFolderAdapter` (`src/adapters/hot-folder.ts`)

For the office tier: polls a directory (via the File System Access API) for new
scanner output files.

```ts
import { HotFolderAdapter } from "@epicscrum/scan-bridge";

const adapter = new HotFolderAdapter({
  directory: someFileSystemDirectoryHandle, // implements HotFolderDirectoryLike
  pollIntervalMs: 2000,                     // default 2000
  onFile: async (result) => {
    // result: ScanBridgeCaptureResult, source: "hot-folder"
    await upload(result);
  },
});

await adapter.start();        // runs one immediate poll, then polls on an interval
const found = await adapter.pollOnce(); // manually trigger a single poll; returns count of new files processed
adapter.stop();                // clears the polling interval
```

`HotFolderAdapterOptions`: `{ directory: HotFolderDirectoryLike, pollIntervalMs?: number, onFile: (result: ScanBridgeCaptureResult) => Promise<void> | void }`.

`HotFolderDirectoryLike` / `HotFolderFileHandleLike` are minimal structural
interfaces compatible with the browser File System Access API
(`FileSystemDirectoryHandle` / `FileSystemFileHandle`), so they can be mocked in
tests without a browser.

Only `.jpg`, `.jpeg`, `.png`, and `.pdf` files are picked up; each file name is
tracked in an internal `seen` set so it is only processed once per adapter
instance.

## Verification

```sh
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run build       # emits dist/esm, dist/cjs, dist/types
npm run smoke       # imports the built ESM entry point
```

`npm run prepublishOnly` runs all four in sequence and is the gate npm runs
automatically before `npm publish`.

## Related

- EpicScrum ecosystem package-selection guide (current publish status across
  all EpicScrum packages):
  https://github.com/epicscrum/EpicScrum/blob/main/docs/package-selection-guide.md

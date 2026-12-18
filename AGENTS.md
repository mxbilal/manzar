# AGENTS.md

Manzar is a free screen recorder and video editor for Mac and Windows: Electron, React and TypeScript,
with a native Rust compositor. It is built on OpenScreen 2.5.0 (MIT). This is the guide for anyone, human
or AI, changing the code.

## Commands

- Install: `npm ci` (Node 22, npm only: native modules are rebuilt from `package-lock.json`)
- Run: `npm run dev`; interface only, in a browser: `NO_ELECTRON=1 npm run dev`
- Types: `npx tsc --noEmit` **and** `npx tsc -p tsconfig.test.json --noEmit`
- Tests: `npx vitest --run <path>` while working, `npm run test` once at the end. Never `test:watch`
- Lint: `npm run lint`, fix with `npm run lint:fix`
- Translations: `npm run i18n:check`
- Installers: `npm run build:mac`, `npm run build:win`
- Icons: edit the drawings in `build/brand`, then `npm run icons`

Node 25 and later break the interface tests (they ship their own `localStorage`). Use Node 22 or 24.

## Where things are

- `src/components/launch/`: the recording bar and the camera circle
- `src/components/ai-edition/`: the editor
- `src/styles/design-tokens.css`: colours, type and spacing
- `src/i18n/locales/`: every text, in every language
- `electron/`: windows, files, recording
- `electron/native/`: screen capture helpers, Swift on the Mac and C++ on Windows
- `crates/`: the compositor that draws the preview and the export
- `technical-documentation/`: how the engine works

## The camera circle

- `src/hooks/useFloatingCameraPreview.ts` sends the camera's middle square to the circle's window, about
  25 times a second, and waits for each frame to arrive before sending the next.
- `src/lib/cameraPreview.ts` decides sizes, the opening corner and snapping.
- `electron/windows.ts` moves the window. The corner it is left in becomes the camera's corner in the
  project (`importPendingRecording`).
- The circle must never appear in the recording itself. It is excluded from capture by window id on the
  Mac and by content protection on Windows; keep both.
- During a Windows recording the native helper owns the camera, so frames come from
  `electron/windowsCameraPreview.ts` instead of the browser.

## Design rules

- One accent, marigold `#f5a83b`, always with dark text on it. As text on a light surface use
  `--accent-text`.
- Red means recording and nothing else.
- Neutral graphite surfaces. No glows, gradients on controls, or emoji. Sentence case.
- Every new text goes in all languages.

## Names that stay as they are

The `.openscreen` project extension, the `OPENSCREEN_*` variables, the native helper file names and the
MCP server name `openscreen` are shared formats. Changing them breaks saved projects and integrations.

The copyright lines in `LICENSE` must stay.

## Good to know

- Screenshots of the recording bar need `OPENSCREEN_DISABLE_CONTENT_PROTECTION=1`.
- The app runs once per user: quit it before starting another copy.
- Native helpers in `electron/native/bin/<platform>/` must all come from the same build.
- Manzar sends no usage data. Keep it that way.

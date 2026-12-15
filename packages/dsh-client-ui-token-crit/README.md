# @dsh-plugins/client-ui-token-crit

English | [中文](README.zh.md)

A floating token-usage "crit damage" meter widget (web plugin). Pure UI: it
registers a draggable, resizable, collapsible transparent widget in
`shell.overlay` that shows the current session's cumulative token usage in
real time and triggers game-style crit animations as usage grows. It also
contributes a native usage section to the official session panel (harness
0.3.0).

## Preview

![Token crit widget preview: real-time usage counter with crit animations](../../docs/previews/token-crit-widget.png)

## Features

- **Real-time cumulative usage**: reads the `tokenUsage` session projection
  (input + cached read + cached write + output) through the standard
  `useSessions` prop — no Host RPC, no polling (the projection push frames are
  reactive).
- **Bottom status bar (harness 0.2.1)**: the ⚙ settings panel can add a
  full-width `shell.bottom` row under the three columns with the current
  session's total and its input / cache / output split. It is off by default,
  renders nothing without a selected session, and yields to the official
  bottom-panel plugin when that one is enabled (the slot is single-occupant;
  this plugin registers at a lower precedence).
- **Native session panel (harness 0.3.0)**: contributes a `Token usage` section
  to the official session panel (`conversation.session.panel.section`, order
  110). It shows the session's cumulative tokens, context-window occupancy (the
  next-request estimate, preferring `projectedTokens` over `pressureTokens`;
  warns from 80% and turns critical from 95%, with an accessible progress
  bar), and cache hit rate (`cacheRead / (uncachedInput + cacheRead +
  cacheWrite)`). Rows are hidden individually when their data is unavailable.
  A present zero is valid data: the total shows `0 tok`, and a zero context
  estimate shows `0%` with an empty bar. The section follows the app's locale,
  light/dark theme tokens and reduced-motion preference. No extra setup is required: enable the session panel from the
  Chat view header. Closing the widget on the Widgets manager page also hides
  this section; docking it in the card container does not.
- **Crit animations**: on growth — screen shake + flash + floating `+N` damage
  numbers split by input/output, particle bursts, combo counter; large deltas
  trigger a neon magenta `暴击!` / `CRIT!`, edge glow, optional sound effects.
- **Cyberpunk HUD style**: neon cyan↔magenta gradient digits with
  chromatic-aberration (RGB-split) glow, HUD corner brackets, and a unified
  cyan/magenta crit palette (input = cyan, output = magenta, crit = hot pink).
  The digits and label carry a failing-neon-tube flicker (random brightness
  dips, driven from the animation loop so it survives badge remounts), with
  brief random-character glitch bursts during the flicker (commas kept, so
  the number still reads as itself while corrupting).
- **Ambient particles**: ember particles slowly rising over a transparent
  background (count and color adjustable).
- **Light-background adaptation**: the widget auto-detects the host theme
  (falling back to the OS color-scheme) and switches to a deeper neon palette
  with normal compositing so it stays readable on pale surfaces; override via
  the settings panel (auto / light / dark).
- **Configurable**: the ⚙ settings panel — itself localized zh/en, following
  the widget's language switch — adjusts language, number format / font size,
  label, combo, particles, crit threshold / ratio, sound, edge glow, neon
  flicker and glitch intensity (off/low/med/high) in real time; every panel
  option plus position/zoom persist to `localStorage`. A ⚡ **Test FX**
  button in the panel replays the full crit sequence (damage numbers,
  particles, combo, edge glow, sound) without changing the real counter.
- **Reduced-motion aware**: when the OS `prefers-reduced-motion` is set, the
  decorative motion — number pop, crit shake/flash, edge glow, neon flicker,
  glitch and ambient ember drift — is gated off, while the core crit feedback
  (floating damage numbers + particle burst) still plays.

## Structure

```
src/index.ts                  # Host empty apply (pure UI plugin)
src/client/index.ts           # Browser apply + inject
src/client/TokenCritWidget.tsx
src/client/TokenCritFx.ts     # Canvas effects layer (particles / floats / combo)
src/client/TokenCritWidget.module.css
src/client/locales.ts         # zh/en dictionaries for the native session-panel section
src/client/panel-metrics.ts   # Pure token total / cache hit / context occupancy helpers
src/client/panel-visibility.ts # Mirrors the Widgets manager's disabled state as an observable
src/client/SessionPanelSection.tsx
src/client/SessionPanelSection.module.css
lib/index.js                  # Host build artifact (static)
lib/client.js                 # Browser build artifact (ModuleLoader CJS bundle)
```

## Build

The root `scripts/build.mjs` builds with esbuild; this package's
"Token-crit client bundle" section produces `lib/client.js`:

```bash
pnpm install
pnpm build   # equivalent to `node scripts/build.mjs` from the repo root
```

## Mounting

This is a pure client-side surface plugin: once it (together with the
dependencies declared in its `dsh.client`) is added to the deployed web plugin
table / host `cordis.yml`, the browser loads `lib/client.js` through
`exports["./client"]` and renders the widget in `shell.overlay`.
Installing `@dsh-plugins/dsh-widgets-plugin` (once published:
`dsh plugin --profile <name> add @dsh-plugins/dsh-widgets-plugin`) mounts this
widget together with the balance dashboard and the other widgets in one layer;
for local development you can `link:` the bundle directory from this repo (see
"安装" in the root README).

## Usage

No configuration is needed after mounting — open any session to see the widget:

1. **Watch usage** — open a session; the transparent widget shows the session's
   cumulative token usage (input / cached read / cached write / output) in real
   time, with crit animations and `+N` damage numbers as usage grows.
2. **Open the native session panel** — switch to the Chat view and click the
   session-panel toggle in the header. Once the session reports a `tokenUsage`
   projection (including a valid all-zero one), the
   `Token usage` section lists cumulative usage, context occupancy (when an
   estimate and window are available) and cache hit rate (when prompt input is
   non-zero). Hover a row for its definition. Closing the widget in the Widgets
   manager page hides this section too; docking it in the card container does
   not.
3. **Reshape it** — drag the header to move, drag a corner to resize, click the
   collapse button to shrink it to a compact pill. The badge and its settings
   panel are clamped through `client/overlay-inset.ts`: inside the official
   Electron desktop (a 40 px caption strip on Windows, the 48 px
   traffic-light band on macOS) the top edge stops below the shell's window
   chrome instead of slipping under the caption or the native window buttons;
   plain web has no such band and keeps the original placement.
4. **Open settings** — click the ⚙ on the widget to adjust language (zh/en),
   number format / font size, label, combo, particle count and color, crit
   threshold / ratio, sound, edge glow in real time; all settings (panel
   options, position and zoom) are persisted to `localStorage` automatically
   and survive a page reload. Hit the
   ⚡ **Test FX** button to preview the crit effects without touching the real
   counter.
5. **Hide it** — the settings panel can hide the widget; re-enable it later via
   the host's web plugin table.

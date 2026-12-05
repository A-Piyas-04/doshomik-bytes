# Demo HTML lessons

Self-contained HTML documents stored in `learn_items.html` and shown inside the lesson screen of
the mobile app (a WebView on Android and iOS, a sandboxed `<iframe srcdoc>` on the web build).
`db:seed-demo` reads them from this folder.

Three lesson kinds use them:

| Kind | Files | What it is |
|---|---|---|
| `interactive` | `interactive-*.html` | Something to try: sliders, buttons, taps. Fits one phone screen. |
| `diagram` | `diagram-*.html` | A designed, static explanation: a flow, a labelled figure, a step-by-step chart. May be taller than one screen; it scrolls with the lesson. |
| `board` | `board-*.html` | A worked example on a sheet of paper: a question, an annotated equation, real numbers revealed one tap at a time, a figure, a one-tap check. **Built** from [`../boards/`](../boards/README.md); never edit these files by hand. |

A course never has a plain-text step (owner, 5 Dec 2026). Where a step has no video or
interactive, it is a board.

## The contract with the app

- **One file, nothing outside it.** Inline `<style>` and `<script>`, inline SVG. No `fetch`, no
  external fonts, images, scripts or links. Under 60 KB (the column allows 200,000 characters).
- **Start with** `<!doctype html>`, `<html lang="en" data-theme="light">`, `<meta charset="utf-8">`
  and `<meta name="viewport" content="width=device-width, initial-scale=1">`.
- **Theme.** The app inserts `data-theme="light"` or `data-theme="dark"` as the first attribute of
  `<html>`. All colours come from the CSS variables below, switched on `[data-theme="dark"]`.
- **Height.** The app measures the document and sizes the frame to it, so the page has its natural
  height: no `100vh`, no fixed full-screen layouts, no inner scroll areas. An interactive should
  be at most about 640 px tall at 390 px wide; a diagram can be longer.
- **Width.** 320 to 430 px. The frame spans the screen edge to edge, so the page pads itself:
  16 px left and right, 8 px top, 24 px bottom. Never scroll sideways.
- **No title.** The lesson screen already shows the title and a one-line instruction above the
  frame. Start with the content.

## Look

The app's palette (`apps/mobile/src/theme/tokens.ts`), one job per colour:

```css
:root, [data-theme="light"] {
  --bg: #F8F0E2; --surface: #FFFFFF; --elevated: #F1E0C5; --border: #E3D6C1; --divider: #ECE2D2;
  --text: #151820; --text2: #4A4F58; --text3: #7A7F86;
  --accent: #285763; --on-accent: #FFFFFF; --accent-wash: #DFEEEE; --mint: #4CA0A3;
  --gold: #D2A452; --gold-wash: #F1E0C5; --gold-text: #7D5A1A;
  --danger: #D33A40;
}
[data-theme="dark"] {
  --bg: #151820; --surface: #1D2129; --elevated: #272C35; --border: #2F3540; --divider: #252A33;
  --text: #F1E0C5; --text2: #B5AC9D; --text3: #857E73;
  --accent: #4CA0A3; --on-accent: #151820; --accent-wash: rgba(76,160,163,0.16); --mint: #4CA0A3;
  --gold: #D2A452; --gold-wash: rgba(210,164,82,0.16); --gold-text: #E2BE7C;
  --danger: #EF5A5F;
}
```

- **Teal** (`--accent`, `--mint`) is the structure: the main data, the flow, the active control.
- **Gold** marks the one thing to notice: the result, the highlighted step, the output.
- **Red** (`--danger`) only for something going wrong: overshooting, overfitting, an error.
- **Paper, with a solid edge.** A white block on the cream page blends in with a faint border
  (owner, 5 Dec 2026). Every white block is a sheet of paper: `--surface` with a fine grain and a
  2 px ink edge (`#151820`; cream `#D9C7A8` in the dark theme), radius 6 px. Hand-written pages
  get this from `pnpm --filter @doshomik/api demo:paper` (`../boards/paper.mts`, which lists each
  page's white blocks); boards have it in their kit. A new page adds its blocks to that list.
- Type: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; numbers and code in
  `ui-monospace, "SF Mono", Menlo, Consolas, "Roboto Mono", monospace`. Body 15 to 16 px, labels at
  least 12 px, strong weight contrast between a heading and its text.
- Not allowed (owner's rules, `docs/frontend_anti_patterns.pdf`): gradients, glows, glass, heavy
  shadows, coloured left-border stripes, cards inside cards, pills everywhere, emoji, decorative
  icons or blobs, em dashes, marketing copy ("Let's dive in", "Unlock"), a big heading over faded
  grey paragraphs.
- Copy: plain British English, short sentences, numbers shown, nothing a learner has to guess.

## Touch

- Targets at least 44 px. Range inputs styled with a 28 px thumb and an 8 px track.
- Tap and drag only (pointer events). Nothing depends on hover.
- `touch-action: manipulation` on controls, so a double tap doesn't zoom.
- Buttons are `<button>`, sliders `<input type="range">` with a visible label and value. Results
  that change go in an `aria-live="polite"` element. SVG figures get `role="img"` and an
  `aria-label`.
- Animations are short and only explain something. Honour `prefers-reduced-motion`.

## Checking one

Screenshot it at phone size in both themes (Chrome through the DevTools protocol; Chrome's own
`--screenshot` can't go below about 500 px wide on some systems):

```sh
node demo/shoot.mjs out/ demo/artifacts/diagram-x.html            # light and dark, 390 px wide
node demo/shoot.mjs out/ demo/artifacts/board-x.html --reveal     # a board with every step shown
```

Each shot prints its height and `overflowX`, which must be 0.

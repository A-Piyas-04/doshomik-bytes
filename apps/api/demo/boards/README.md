# Worked-example boards

A board is a course step that explains an idea the way a teacher works it out on paper: a
question, the rule as an annotated equation, a worked example with real numbers revealed one tap at
a time, a figure, the idea in one line, and a one-tap check. It is the `board` learn item kind
(migration `…011`), an HTML page like `interactive` and `diagram` (contract in
[`../artifacts/README.md`](../artifacts/README.md)).

Boards replace text notes in courses. The owner (5 Dec 2026): plain-text steps are unreadable;
learning should be quick, visual and have a hook. When a step has no video or interactive, it is a
board, never a paragraph.

## Files

| File | What it is |
|---|---|
| `kit.css` | The look: the paper sheet, maths, steps, figures, check. Edit here only. |
| `kit.js` | Step-by-step reveal and the check question. |
| `build.mts` | Wraps each `src/<name>.html` in the kit and writes `../artifacts/board-<name>.html`. |
| `src/<name>.html` | One board's content (inside the sheet). First line: `<!-- title: … -->`. |

```sh
pnpm --filter @doshomik/api demo:boards              # build all
pnpm --filter @doshomik/api demo:boards softmax      # names containing "softmax"
node demo/shoot.mjs <outDir> demo/artifacts/board-softmax.html --reveal   # phone screenshots, both themes
```

`demo/artifacts/board-*.html` are build output: never edit them by hand. `db:seed-demo` reads them.

## The look

- **Paper.** The sheet is white paper with a fine grain and faint graph rules, a solid 2 px ink edge
  and a 6 px radius, on the near-white page. In the dark theme it is a slate sheet with a cool grey edge.
  Owner's rule: a white block on the page must never blend in; it needs a solid edge.
- **Type.** The question and the one-line summary in serif; maths in a maths serif with italic
  variables and upright numbers; worked numbers in mono; everything else sans.
- **Colour, one job each.** Ink for text and edges. Teal for structure: section heads, braces,
  lines of a plot, the step button. Gold for the one thing to notice: the boxed answer, the
  highlighter stroke, the winning bar. Red only for something going wrong (overshoot, a wrong
  answer). Nothing else.
- **Not allowed:** gradients (beyond the kit's paper rules), shadows, glows, emoji, cards inside the
  sheet, coloured stripes, em dashes, marketing copy.

## Anatomy (use the classes; see `src/softmax.html` and `src/gradient-descent.html`)

```html
<p class="hook">The opening question: concrete, with numbers, makes you want the answer.</p>
<p class="lede">One sentence that says what the tool does. Optional.</p>

<section class="part">
  <h2><span>01</span>The rule</h2>
  <div class="eq" role="math" aria-label="spoken form">…</div>   <!-- .sm / .xs for long ones -->
  <dl class="where"><dt>&eta;</dt><dd>meaning</dd></dl>
</section>

<section class="part">
  <h2><span>02</span>Work it through</h2>
  <ol class="steps" data-steps id="work">
    <li><span class="say">What this step does</span><span class="calc">0 − 0.1 × (−6) = <b>0.6</b></span></li>
    …
  </ol>
</section>

<section class="part" data-after="work">  <!-- appears after the last step -->
  <h2><span>03</span>Notice</h2>
  <ul class="facts"><li><span class="lhs">z + 5</span><p>…</p></li></ul>
  <p class="oneline">The idea in one line, with <span class="mark">the key phrase</span> marked.</p>
</section>

<section class="part check" data-after="work">
  <h2><span>04</span>Check yourself</h2>
  <p class="q">Question?</p>
  <div class="opts">            <!-- .opts.col for long options -->
    <button type="button" class="opt m" data-right>right answer</button>
    <button type="button" class="opt m">wrong</button> …
  </div>
  <p class="why"><b class="verdict"></b>Why, in one or two sentences.</p>
</section>
```

Maths pieces: `.v` italic variable, `.fn` upright function name, `.op` operator, `<sub>`/`<sup>`,
`.frac` (two children: numerator, denominator), `.lim` (a big `&Sigma;` with `<small>` limit),
`.ann` (term, `.br` brace, `.l` label underneath; `.ann.over` puts it above, for numerators;
`.ann.g` in gold for the term that matters most), `.math` for maths inside a sentence, `.mat`
(a small bracketed matrix: its cells as `<span>`s, row by row; `style="--cols:3"` for three
columns).

Worked numbers: `.calc` lines, `.tbl` tables (rules only, no box), `.boxed` for the final answer,
`.mark` highlighter for a key phrase, `.dim` for a side remark. Under a calculation, a line of
plain words is `.calc.note` (quiet) or `.calc.words` (body ink). In `.facts`, `.lhs.bad` and
`.lhs.gold` colour the number on the left.

Figures: inline SVG in `<figure class="fig">` with `role="img"` and an `aria-label` that says what
it shows. Classes: `.axis`, `.grid`, `.line` (teal), `.line-g` (gold), `.line-r` (red), `.dash`,
fills `.f-a .f-m .f-g .f-r .f-ink .f-p .f-w`, outlines `.o-ink .o-a .o-g`, text `.t-b` (bold ink),
`.t-m` (mono), `.t-a` (teal), `.t-g` (gold), `.t-r` (red). Text in SVG is 12 px at least, and
stays so only if the viewBox is no wider than the space the figure gets: about 282 inside a
numbered step, 350 directly in a part. A wider viewBox shrinks every label.

## Writing rules

- Every number is right. Work it out (a quick `node -e` helps) before you write it.
- Short sentences, plain British English, no em dashes. Numbers do the explaining; prose only
  joins them. A sentence of more than about 20 words is too long.
- Three to five worked steps. Each step is one move, with its result in bold.
- The check has one clearly right answer and plausible wrong ones (the usual mistakes).
- Width 320 to 430 px: nothing may overflow sideways. Long equations get `.eq.sm` or `.eq.xs`, or
  split over two `.eq` lines.
- Check both themes with `--reveal` screenshots before you call one done.

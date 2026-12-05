# Video production

How Doshomik Bytes makes its lesson reels: the rules, the formats, the voice, the pipeline and the record of every reel made so far. Written 5 Dec 2026, from the generator code, the implementation notes (§2.14, §2.19) and the owner's reviews.

Read this before you make, restyle or re-voice a video.

## 1. Where things are

| What | Where | In git? |
| --- | --- | --- |
| The finished videos (master copy) | `apps/api/demo/library/` (`lectures/restyled/`, `styled/reels/`, the `course/` cuts, `manifest.json`) | Yes |
| The generator: scripts, drawings, renderer, narration | `videoes-archive/_generator/` (its own `README.md`) | **No.** `videoes-archive/` is git-ignored and exists only on the machine that made the videos |
| The demo seed that posts the videos | `apps/api/src/scripts/demo-content.ts`, `demo-data.ts` | Yes |

The generator not being in git is a risk: if that machine is lost, the videos can still be served but no longer changed. Keep a copy of `videoes-archive/_generator/` somewhere safe, or move it into the repo (it is about 2 MB without `node_modules/`).

## 2. Why the rules are what they are

- **30 Nov 2026: the first 30 lectures.** They were drawn with the app's own palette, an area-colour header band, white panels and a boxed caption. The owner rejected the look: they "feel like a part of the app UI", like "narrating another app's screen recording, not like real course reels". In Reels and the feed, a video has to look like content, not chrome.
- **1 Dec 2026: the styled engine.** 25 styled reels, each in its own art style with its own narrator. The first 30 lectures were redrawn in it (21 rendered so far). The app-look originals were deleted.
- **The voice.** The old demo videos used the Windows SAPI voice "David". The owner asked for "a more realistic voice", with "textures, realism, emotions on the basis of the situation of the explanation". That became Kokoro v1.0 with a mood per scene, a small room and room tone.
- **5 Dec 2026: a Voicebox trial.** Voicebox (Chatterbox Turbo and Qwen3-TTS voices) was tried on five extra reels and not adopted. It was uninstalled and the trial deleted; Kokoro stays.

## 3. Non-negotiables

Visual:
1. **Content, never chrome.** No app palette, header bands, cards, panels, tab bars, boxed captions or progress bars. Nothing that could be mistaken for a screen of this app or any other.
2. **One art style per reel, never repeated.** Check the register (§11) before choosing. Mix 2D and 3D across a batch; at least one in three should be 3D or 2.5D.
3. **Full-bleed.** The picture fills the frame edge to edge with a real surface: paper, wood, leather, a wall, a lightbox. Props at the edges make it a place, not a slide.
4. **Every reel has its own fonts, palette and backdrop texture.** The app's design rules (`docs/frontend-implementation-notes.md`, the anti-pattern PDF) govern app screens, not video art.
5. **Motion all the time.** A slow camera push in every scene, 0.35 s dissolves between scenes, and things that move on the word that names them.

Voice:
1. **A real-sounding person, never SAPI.** Emotion follows the moment: curious on the question, amazed on the reveal, serious on the catch, warm on the wrap-up.
2. **One narrator per reel.** Styled reels each have their own narrator. A course keeps one teacher across its lessons.
3. **Open, commercially usable engines only**: Apache-2.0 or MIT, run locally, nothing sent outside. Never a non-commercial model. Never clone a real person's voice.

## 4. Format

| | Reel | Lesson cut |
| --- | --- | --- |
| Frame | 1080×1920 (9:16), 30 fps | 864×1080 (4:5), cropped from the reel |
| Length | 59.5 s at most; 40–55 s is the sweet spot | Same as its reel |
| Structure | 6 scenes, one picture each, 0.35 s dissolves, 0.04 camera push per scene | |
| Video | H.264 High 4.1, CRF 19, yuv420p, keyframe every 60 frames, `+faststart` | CRF 22 |
| Audio | AAC 160 kb/s, 48 kHz stereo, −16 LUFS integrated, true peak −1.5 dB, LRA 9 | Copied from the reel |
| With it | A cover JPEG and a WebVTT caption file per reel | A poster JPEG |

## 5. Safe zones (1080×1920)

Tall phones crop about 100 px off each side, the reel viewer covers the bottom third with its caption and scrim, and the feed shows covers cropped to the centre 4:5 (y 285–1635).

| Zone | Where | What goes there |
| --- | --- | --- |
| Title | y 300–460 | The reel's title, two lines at most. Also inside the feed's 4:5 crop, so the cover reads |
| Picture | y 480–1150 | Everything the viewer must see |
| Captions | y 1170–1320 | One line of spoken words, the current word marked |
| Sides | x 110–970 | Nothing important outside this |
| Below y 1320 | | Texture and props only: the app's UI sits on top of it |

## 6. Drawing a reel

A reel is one TypeScript file: `export const visual: StyledVisual = { backdrop, frame, scenes, caption, push, poster }`. Each scene is a function `(p, c) => svg` of its progress `p` (0–1), with `c.cue('word')` giving the moment that word is spoken. The kit is `videoes-archive/_generator/styled/skit.mts`.

Lessons learned while drawing the 60:
- **Cue motion to words.** Take cue words from the captions (`c.cue('multiply')`); the visual moves when the voice says it. Cues are capped at 84% of a scene so the last beat lands.
- **Draw the backdrop once** (`backdrop`, rasterised a single time). Put moving set pieces in `frame()`.
- **No straight horizontal rules across the frame.** A seam, a shelf edge or a divider line reads as UI. Use vertical planks, irregular edges and props.
- **Text must read on its surface.** Thin red pencil on dark wood vanished; cream grease pencil works. Check every label at phone size on the contact sheet.
- **Check the font has the glyph.** A missing `✓` falls back silently. Draw ticks and symbols as paths.
- **Real numbers.** Plots, kernels and sums are computed, not faked: a reel that shows a convolution, a fitted curve or a sum runs the real maths.
- **Solid figures.** Semi-transparent "ghost" people and bars over faces look broken. Dim with colour, not opacity.
- **Fonts are open-licence** (OFL or Apache-2.0), loaded as paths with opentype.js, licence texts kept beside them.

## 7. Writing

- The first line is the hook and lands in under 4 seconds. A question or a surprising fact, never a greeting.
- No "hi", no "in this video", no hype words ("mind-blowing", "game-changer"), no em dashes.
- One mechanism per reel, explained so the viewer could explain it back.
- Plain English for readers whose first language is Bangla: short sentences, everyday words, one new term at a time.
- 100–125 spoken words for six scenes. Each scene is one picture's worth.
- `{shown|spoken}` shows one thing and says another: `{√d|root d}`, `{×8|times eight}`.
- Punctuation carries the intonation: "?" rises, "!" lifts, a comma is a breath.
- The caption is exactly what is said. The build refuses a scene whose caption and narration differ.

## 8. Voice

### 8.1 Engines

| Engine | Licence | Used for | How emotion is made |
| --- | --- | --- | --- |
| Kokoro v1.0 (82M, ONNX) | Apache-2.0 | All 55 reels | Per-scene mood: speed, pitch lift, level, pause before |
| Windows SAPI | | Never again | |

### 8.2 Moods

One letter per scene in the script's `moods` string (`videoes-archive/_generator/voice.mts`). Lead is the pause before the scene; gain is the level change in the mix. Speed and pitch shape Kokoro's delivery.

| Key | Mood | Speed | Pitch (semitones) | Gain (dB) | Lead (s) | Typical scene |
| --- | --- | --- | --- | --- | --- | --- |
| c | curious | 1.02 | +0.35 | +0.5 | 0.25 | The hook |
| a | amazed | 0.98 | +0.55 | +0.7 | 0.30 | The reveal |
| k | calm | 0.95 | 0 | 0 | 0.35 | Step-by-step explanation |
| w | warm | 0.97 | +0.15 | +0.2 | 0.35 | The wrap-up, the takeaway |
| s | serious | 0.93 | −0.45 | −0.4 | 0.45 | The catch, the warning |
| b | bright | 1.04 | +0.70 | +1.0 | 0.50 | The last line |

### 8.3 Mastering chain

1. Each scene's clip is trimmed (silence under 0.01, keeping 30 ms before and 80 ms after) and placed at its scene's start plus its lead, with 4 ms fades.
2. EQ: high-pass at 75 Hz, +1.8 dB low shelf at 180 Hz (body), +1.6 dB at 3.2 kHz (presence), −1 dB at 6.5 kHz (less hiss).
3. A small synthetic room about 18 dB under the voice, so it does not sound like it came out of a box.
4. Room tone: faint pink noise, so pauses sound like a quiet room rather than digital silence.
5. Compressor (threshold 0.1, ratio 2.5, attack 6 ms, release 140 ms), then two-pass loudnorm to −16 LUFS, true peak −1.5 dB.

Word timing for captions comes from faster-whisper (small) aligned against the script, cached per clip.

## 9. Pipeline

### 9.1 The library reels (Kokoro)

From `videoes-archive/_generator/` (requirements in its README):

```sh
node --experimental-strip-types build.mts speak   --set styled            # narrate, cached in .work/
node --experimental-strip-types build.mts preview --set styled <slug>     # contact sheets in .work/
node --experimental-strip-types build.mts render  --set styled <slug>
node --experimental-strip-types build.mts publish                          # into apps/api/demo/library
pnpm --filter @doshomik/api db:seed-demo
```

`--set restyled` for the 30 lectures. `publish` merges new renders into the library and refuses to run when nothing was rendered; delete the renders from the archive afterwards.

## 10. QA checklist

Before a reel is published:
- [ ] Contact sheet read at full size: full-bleed, no app chrome, nothing outside the safe zones, every label readable.
- [ ] The style is not in the register below.
- [ ] Every clip transcribes back to its script (whisper match of 0.9 or more), 1.6–3.8 words a second, no clipping, no tag spoken as a word.
- [ ] Length 59.5 s or less.
- [ ] ffprobe: 1080×1920, 30 fps, H.264 High, AAC 48 kHz stereo.
- [ ] Loudness about −16 LUFS, true peak −1.5 dB or lower.
- [ ] Three frames pulled from the final MP4 and looked at: start, middle, end.
- [ ] Cover JPEG and VTT present, manifest entry added.
- [ ] Watched once with sound, start to finish, by a person.

## 11. Register of every reel

L = the 30 lectures (restyled), S = the 25 styled reels. "Library" means published in `apps/api/demo/library/`.

| # | Slug | Area | Art style | Dim. | Voice | Status |
| --- | --- | --- | --- | --- | --- | --- |
| L01 | `rules-or-examples` | ML fundamentals | Sumi-e ink brush on rice paper (2D) | 2D | af_heart | library |
| L02 | `linear-regression-best-line` | ML fundamentals | Mid-century modern travel poster (2D) | 2D | af_heart | library |
| L03 | `loss-functions-measuring-mistakes` | ML fundamentals | Gouache children's book illustration (2D) | 2D | af_heart | library |
| L04 | `batches-and-epochs` | ML fundamentals | Industrial factory conveyor infographic (2D) | 2D | af_heart | library |
| L05 | `momentum-and-adam` | ML fundamentals | Sports broadcast telemetry, ski run (2D) | 2D | af_heart | library |
| L06 | `train-validation-test` | ML fundamentals | Bureaucratic paperwork and rubber stamps (2D) | 2D | af_heart | library |
| L07 | `layers-and-the-forward-pass` | Deep learning | Neon wireframe 3D tunnel (3D) | 3D | af_bella | library |
| L08 | `cross-entropy-loss` | Deep learning | Casino odds board and chips (2D) | 2D | af_bella | library |
| L09 | `vanishing-gradients` | Deep learning | X-ray scan on a lightbox (2D) | 2D | af_bella | library |
| L10 | `dropout` | Deep learning | Cross-stitch embroidery on linen (2D) | 2D | af_bella | library |
| L11 | `batch-normalisation` | Deep learning | Audio mixing desk with VU meters (2D) | 2D | af_bella | library |
| L12 | `weight-initialisation` | Deep learning | Botanical seed-packet illustration (2D) | 2D | af_bella | library |
| L13 | `images-as-numbers` | Computer vision | Roman mosaic tiles (2D) | 2D | af_heart | library |
| L14 | `stride-and-padding` | Computer vision | Letterpress type in a printing chase (2D) | 2D | af_heart | library |
| L15 | `pooling` | Computer vision | Origami folded paper (3D) | 3D | af_heart | library |
| L16 | `feature-hierarchy` | Computer vision | Natural history museum specimen case (2D) | 2D | af_heart | library |
| L17 | `data-augmentation` | Computer vision | Instant-photo wall with tape (2D) | 2D | af_heart | library |
| L18 | `vision-transformer-patches` | Computer vision | Patchwork quilt (2D) | 2D | af_heart | library |
| L19 | `queries-keys-values` | Transformers | Library card catalogue (2D) | 2D | af_bella | library |
| L20 | `multi-head-attention` | Transformers | Orchestra and sheet music (2D) | 2D | af_bella | library |
| L21 | `scaled-dot-product` | Transformers | Physics lab precision instruments (3D) | 3D | af_bella | library |
| L22 | `causal-masking` | Transformers | Film noir, high-contrast black and white (2D) | 2D | af_bella | drawn, not rendered |
| L23 | `layer-norm-and-residuals` | Transformers | Metro map diagram (2D) | 2D | af_bella | drawn, not rendered |
| L24 | `encoder-vs-decoder` | Transformers | Split-flap departure board (3D) | 3D | af_bella | drawn, not rendered |
| L25 | `next-token-prediction` | LLMs | Typewriter on a manuscript page (2D) | 2D | af_heart | drawn, not rendered |
| L26 | `temperature-and-sampling` | LLMs | TV weather map (2D) | 2D | af_heart | drawn, not rendered |
| L27 | `context-window` | LLMs | Ancient scroll and wax seal (2D) | 2D | af_heart | drawn, not rendered |
| L28 | `in-context-learning` | LLMs | Flash cards on a classroom corkboard (2D) | 2D | af_heart | drawn, not rendered |
| L29 | `instruction-tuning-and-rlhf` | LLMs | Shadow puppet theatre (2D) | 2D | af_heart | drawn, not rendered |
| L30 | `retrieval-augmented-generation` | LLMs | Newsroom wire service and teleprinter (2D) | 2D | af_heart | drawn, not rendered |
| S01 | `k-nearest-neighbours` | ML fundamentals | Pencil sketch on paper (2D) | 2D | bf_emma | library |
| S02 | `gans-forger-and-detective` | Deep learning | Neon on black (2D) | 2D | am_puck | library |
| S03 | `ai-agents-think-act-observe` | LLMs | Futuristic holographic HUD (2D) | 2D | am_michael | library |
| S04 | `k-means-clustering` | ML fundamentals | 3D clay render, soft studio light | 3D | af_bella | library |
| S05 | `decision-trees` | ML fundamentals | Minimalism: white space, one line, one accent | 2D | af_nicole | library |
| S06 | `diffusion-models` | Deep learning | Maximalism: loud colour, pattern, collage (2D) | 2D | af_heart | library |
| S07 | `cosine-similarity` | LLMs | Chalk on a real blackboard (2D) | 2D | bm_george | library |
| S08 | `reinforcement-learning` | ML fundamentals | 8-bit pixel art game (2D) | 2D | am_fenrir | library |
| S09 | `learning-rate-mountain` | ML fundamentals | 3D low-poly landscape | 3D | af_kore | library |
| S10 | `quantization` | LLMs | Engineering blueprint (2D) | 2D | bm_fable | library |
| S11 | `logistic-regression` | ML fundamentals | Watercolour on cotton paper (2D) | 2D | af_heart | library |
| S12 | `support-vector-machines` | ML fundamentals | Comic book, halftone pop art (2D) | 2D | af_heart | library |
| S13 | `random-forests` | ML fundamentals | Layered paper cut-out (2.5D papercraft) | 2.5D | af_heart | library |
| S14 | `naive-bayes` | ML fundamentals | Risograph print, two-colour overprint (2D) | 2D | af_heart | library |
| S15 | `principal-component-analysis` | ML fundamentals | Isometric 3D blocks | 3D | af_heart | library |
| S16 | `precision-and-recall` | ML fundamentals | Synthwave, 80s retro grid (2D) | 2D | am_puck | library |
| S17 | `recurrent-neural-networks` | Deep learning | Whiteboard and markers (2D, realistic) | 2D | am_michael | library |
| S18 | `autoencoders` | Deep learning | Voxel 3D cubes | 3D | af_bella | library |
| S19 | `mixture-of-experts` | LLMs | Bauhaus geometric poster (2D) | 2D | bf_emma | library |
| S20 | `lora-fine-tuning` | LLMs | Green-screen terminal, ASCII on a CRT (2D) | 2D | am_fenrir | library |
| S21 | `why-models-hallucinate` | LLMs | Glitch art, vaporwave (2D) | 2D | af_sarah | library |
| S22 | `chain-of-thought` | LLMs | Art deco, gold on black (2D) | 2D | bm_george | library |
| S23 | `object-detection` | Computer vision | Vintage film newsreel, sepia and grain | 2D | bm_fable | library |
| S24 | `clip-images-and-words` | Computer vision | Graffiti street art on a wall (2D) | 2D | af_aoede | library |
| S25 | `knowledge-distillation` | Deep learning | Stained glass (2D) | 2D | af_kore | library |

55 reels in total: 46 in the library, 9 drawn but not rendered. Kokoro voices used so far: af_heart, af_bella, af_nicole, af_kore, af_sarah, af_aoede, am_puck, am_michael, am_fenrir, bf_emma, bm_george, bm_fable.

# Breakdown videos: student dropout paper (prompt)

The prompt the owner gives a separate Claude chat, with the paper's PDF attached, to make the five
Breakdown videos for the student dropout paper (frontend notes §44). The facts in it are the brief's
(`packages/shared/src/papers/content/studentdropout.brief.ts`), which were checked against the published
paper on 14 Dec 2026 (frontend notes §39). For another paper, copy this file and swap the facts.

When the five videos come back, put them in `apps/api/demo/explainers/` and list them under
`sections` in its `manifest.json` (Prototype 2 notes §2.24).

---

```text
I've attached the paper "Predicting student dropout in higher education using Random Forest and survival analysis" (Dermol and Skrbinjek, Discover Education 5:655, 2026). Make me FIVE short vertical videos about it, one for each part of the paper below. They go into a learning app's "Breakdown" tab, where a student taps a part (Problem, Method, Data, Results, Limits) and watches that part's video. The app already has one ~2-minute overview of the whole paper (it covers: why universities spot dropouts too late, four models racing on sign-up data, who drops out and when). These five go one level deeper, one part each. Don't repeat the overview's opening.

AUDIENCE
University students in Bangladesh, reading this paper for the first time. English is their second language. Use plain English, short sentences and everyday words, and introduce one new term at a time, each explained the moment it appears.

THE FIVE VIDEOS (file names in brackets)

1. Problem & Research Questions  [studentdropout-problem.mp4]
   - Universities struggle to spot students who will drop out early enough to help them.
   - Most prediction models need rich data (grades, attendance, surveys) that many universities can't collect.
   - The key idea: predict WHO leaves, and WHEN, using only basic enrolment data every university already has.
   - The paper's three questions, shortened: How well can basic enrolment data predict dropout? Do its risk factors match earlier research? Which enrolment details predict dropout best?

2. How It Works  [studentdropout-method.mp4]
   - Step 1: gather the sign-up records: basic details 1,385 students gave when they enrolled.
   - Step 2: race four models to spot dropouts. A Random Forest wins. Explain a Random Forest in one line: many decision trees vote.
   - Step 3: find what matters with permutation importance: shuffle one detail at a time and watch accuracy fall.
   - Step 4: ask WHEN, not just who. Survival analysis tracks how the risk changes over the years (a 10-year window).
   - The contribution: a Random Forest paired with survival analysis, using only data every university already has.

3. Data & Experiments  [studentdropout-data.mp4]
   - Anonymised records from one Slovenian school's information system.
   - 1,385 bachelor's students in business and economics, 2014 to 2024.
   - 843 dropped out and 542 did not, about 61% and 39%. Show this split visually.
   - Models: a Random Forest, plus Cox regression and Kaplan–Meier curves for the timing.
   - Baselines: logistic regression, gradient boosting, a neural network.
   - Evaluation: 10-fold cross-validation, so every student is tested once on a model that never saw them.

4. Key Results  [studentdropout-results.mp4]
   - Accuracy: Random Forest 88.6%, gradient boosting 73.3%, neural network 69.1%, logistic regression 61.8%. Animate this as a race or bars.
   - The two strongest signals: where students live (residence) and their secondary-school track.
   - International students had 2.41 times the dropout risk.
   - Each extra year of age meant about 5% lower dropout risk.
   - The catch: the model still missed 66 of the 843 real dropouts.

5. Limitations & Future Work  [studentdropout-limits.mp4]
   - Limitations (the paper's own, §5.5): one school and two programmes, so results may not carry over. Enrolment data miss motivation, well-being, family and money. A Random Forest is hard to explain, and the two methods sometimes disagreed.
   - Future work (§5.5): test on other universities; add behavioural and psychological data such as motivation; try other tree ensembles such as XGBoost or CatBoost.
   - End warm: what this means for a student or a university.

FACT RULES
- Use only the numbers above, or numbers you find in the paper that agree with them. The paper has a few internal slips: Table 2 gives 92.2% accuracy and 93.5% F1, but 88.6% appears everywhere else; Table 1's percentages don't match its counts; §3.2 says 8 features but lists 9. So use 88.6%, use counts rather than Table 1's percentages, and don't state a feature count.
- AUC is 0.961, which is not a percentage. Leave it out unless you explain it properly.
- Don't copy the paper's figures or tables (the licence is CC BY-NC-ND). Redraw anything you need from the numbers.
- Nothing may contradict the paper. When in doubt, leave it out.

FORMAT (every video)
- Vertical 9:16, 1080×1920, 30 fps. Portrait only, never landscape.
- Length 30–40 seconds. Never under 30 or over 40.
- About 75–95 spoken words, in 4 scenes. Each scene is one picture, with 0.35 s dissolves between scenes and a slow camera push in every scene.
- H.264 (High profile, yuv420p, CRF about 19, keyframe every 60 frames, +faststart) with AAC audio (160 kb/s, 48 kHz stereo), loudness normalised to −16 LUFS integrated, true peak −1.5 dB.
- Safe zones on the 1080×1920 frame:
  - Optional short title at y 300–460, two lines at most.
  - Everything important in the picture at y 480–1150.
  - Burned-in captions at y 1170–1320: one line, exactly the words spoken, with the current word highlighted.
  - Nothing important outside x 110–970.
  - Below y 1320, only texture and props, because the player's controls sit there.

LOOK
- These must look like real creator content, never like an app screen. No UI cards, panels, tab bars, progress bars or boxed captions.
- Full-bleed: the picture fills the frame edge to edge on a real surface (paper, wood, a desk, a wall), with props at the edges.
- Use ONE art style for all five videos so they feel like a series, with its own fonts, palette and backdrop texture. My suggestion: a 2.5D cut-paper diorama of a university campus and a registrar's desk (paper students, file folders, a big wall clock for "when"). Pick something else if you have a stronger idea, but keep it the same across all five.
- Motion all the time: things move on the word that names them. For example, the clock ticks on "when", the forest of trees grows on "Random Forest", and the bars race on the accuracy numbers.
- No on-screen part numbers ("Part 2 of 5") and no "in the last video". Each video must stand alone, because students can jump straight to any part.

WRITING
- The first line is the hook and lands in under 4 seconds: a question or a surprising fact. Never a greeting, never "in this video".
- No hype words ("mind-blowing", "game-changer") and no em dashes.
- One idea per video, explained so the viewer could explain it back.
- Punctuation carries the intonation: "?" rises, "!" lifts, a comma is a breath.

VOICE
- One real-sounding narrator across all five videos, never robotic text-to-speech.
- The emotion follows the moment: curious on the hook, calm on step-by-step explanation, amazed on the reveal, serious on the catch, warm on the wrap-up.
- Use an open, commercially usable voice engine (Apache-2.0 or MIT, for example Kokoro). Never a non-commercial model, and never a clone of a real person's voice.
- Light room tone under the voice so pauses don't sound like digital silence. No loud music; a soft bed is fine.

GIVE ME BACK, for each of the five
1. The MP4, with the file name above.
2. A poster PNG, 1080×1920, a strong frame from the first scene (studentdropout-problem-poster.png, and so on).
3. A WebVTT caption file (studentdropout-problem.vtt, and so on).
4. The script: each scene's narration, its on-screen text, and its mood.

Before you make anything, show me the five scripts (narration and a one-line picture description per scene) and the art style, so I can check them.
```

# Doshomik Bytes API (Prototype 2)

The backend: a Fastify API and a background worker on PostgreSQL (49 tables, via Kysely).

- **Scope:** `docs/Prototype 2 — Features, Database, Security & Efficiency.md`, on top of `docs/Prototype v1 — Features, User Flows & Database Schema.md`.
- **Decisions, and what is deferred (Redis, Elasticsearch, S3/CDN, FCM…):** `docs/prototype-2-implementation-notes.md`.

## Setup

Requirements:

- Node.js 22+ and pnpm
- PostgreSQL 18 **binaries** at `E:\PostgreSQL\bin` (set `PG_BIN` if they are elsewhere). No running
  service, role or password is needed — see below.
- FFmpeg (`ffmpeg` and `ffprobe` on PATH)

```sh
pnpm install                      # from the repo root
cd apps/api
cp .env.example .env              # then set APP_SECRET and SEED_ADMIN_PASSWORD
pnpm db:up                        # start the development database (first run creates it)
pnpm db:migrate                   # Prototype 1 schema, Prototype 2 migration, backfill, additions
pnpm db:seed                      # first admin + starter content (+ demo Learn content outside production)
pnpm dev                          # API on http://localhost:3000
pnpm worker                       # in a second terminal: media, notifications, email, paper ingestion, search indexing, maintenance
```

### The LAN address is detected, not configured

`PUBLIC_URL` stamps the host into media, upload, share and email links, so a wrong value shows up
as broken images on a phone. Leave it unset in development: [`src/config/env.ts`](src/config/env.ts)
reads this machine's LAN address at boot (skipping virtual, loopback and overlay adapters), so a
wifi change or a new DHCP lease only needs the API restarted. Preview and production set it
explicitly, and an explicit value always wins.

CORS follows the same rule. In development the API accepts any loopback or private-LAN origin on
top of `CORS_ORIGINS`, so dev-machine addresses do not belong in that list; in production only the
listed origins are allowed. The mobile app finds the API the same way, from the Metro host — see
[apps/mobile/README.md](../mobile/README.md).

### The development database needs no password

`pnpm db:up` runs **its own** PostgreSQL cluster on port **55433**, created with `trust`
authentication: local connections are accepted without a password, so there is no role or password
to manage. It is separate from any PostgreSQL service on the machine and never touches it. Its files
live in `E:\Projects\doshomik-dev-data`, outside the repo so Metro does not watch them; its log is
`E:\Projects\doshomik-dev-data-server.log`, beside the data rather than in it (inside, crash recovery
trips over the open log file on Windows and stalls for 30 seconds).

`pnpm db:up` returns only once the server accepts connections. After a reboot without `pnpm db:down`
it first recovers from the unclean shutdown, which can take a minute; it says so and waits. The API
also retries its search warm-up while the database is still starting, so starting both at once is fine.

| Script | What it does |
| --- | --- |
| `pnpm db:up` | Start it. Creates the cluster and both databases on the first run. Safe to re-run; needed once per reboot |
| `pnpm db:down` | Stop it |
| `pnpm db:status` | Running or not |
| `pnpm db:reset` | Delete everything and start empty (then migrate and seed again) |

It is real PostgreSQL, so the schema, full-text search and migrations behave as they will in
production on the VPS or on Supabase. SQLite was considered and rejected: the schema depends on
`tsvector` search, `pg_trgm`, JSONB and UUID types.

### Auth is off during development (`DEV_AUTH_BYPASS`)

While the app and admin panel are being built, `DEV_AUTH_BYPASS=true` (the `.env.example` default) skips sign-in:

- A request **without** an `Authorization` header acts as `DEV_AUTH_USER` (default `admin`), with no token and no two-factor step, so the admin API opens at once.
- Send `x-dev-user: learner1` (or `learner2`, both created by `pnpm db:seed`, password `devpassword`) to act as an ordinary user, e.g. to test follows and likes between two accounts.
- A request **with** a token still goes through real auth, so the sign-in flows can be tested at any time.
- The API refuses to start with the bypass on when `NODE_ENV=production`.

Turning auth back on (planned for the end of development) means setting `DEV_AUTH_BYPASS=false`. The clients must then sign in, and the seeded admin must turn on two-factor sign-in before the admin API opens:

1. `POST /v1/me/2fa/setup` → add the `otpauth_url` to an authenticator app.
2. `POST /v1/me/2fa/enable { code }`.

In development, emails are written to `.dev-mail/` instead of being sent. Set `SMTP_URL` to send them for real.

| Script | What it does |
| --- | --- |
| `pnpm dev` / `pnpm start` | Run the API (watch mode / plain) |
| `pnpm worker` | Run the background worker (only one at a time) |
| `pnpm test` | Vitest against `doshomik_test` (created, wiped and migrated automatically) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm db:migrate` / `db:migrate:down` | Apply / roll back migrations |
| `pnpm db:types` | Regenerate `src/db/types.ts` from the live database |
| `pnpm db:seed` | Create the admin from `SEED_ADMIN_*`; add starter content to an empty database, with an exam for each starter course and a quiz after each of its chapters. Then, on any database, put the paper library (`@doshomik/shared/papers`, the 21 papers the app carries) into it under the app's ids (`src/scripts/paper-library.ts`: safe to repeat; outside production it also replaces the roadmaps with the library's). Outside production, also add the demo Learn content (below) |
| `pnpm db:seed-demo` | Add or refresh the demo Learn content on an existing dev database: 12 lesson videos, 5 interactive lessons, 7 diagrams and the five courses that use them (`src/scripts/demo-data.ts`), then the practice question bank (`demo-questions.ts`), an exam for every course, a quiz after every chapter of a course with two chapters or more, and a concept exam for every concept with 3 or more questions (`practice-seed.ts`). Safe to rerun; never in production. It also syncs the paper library (cards, Learn first, lineage, roadmaps; `src/scripts/paper-library.ts`) and loads the 24 demo paper figures (`demo/figures`, as `demo_only`; `src/scripts/demo-figures.ts`) |
| `pnpm demo:figures` | Cut the demo figures out of the real papers named in `demo/figures/figures.json` into `demo/figures/<paper>/` (PDFs are cached in the gitignored `demo/.work/pdf/`; pdfjs-dist and @napi-rs/canvas, dev only). `pnpm demo:figures --pages <paper> 3,5` renders whole pages to `demo/.work/figure-pages/` to choose clips. The PNGs are kept in the repo, so seeding doesn't need this |
| `pnpm demo:generate [--preview] [slug…]` | Render the demo lesson videos into `demo/media/` (needs `ffmpeg`; narration needs Windows text-to-speech, otherwise silent with captions). `--preview` writes still frames only. The outputs are kept in the repo, so seeding doesn't need this |
| `pnpm search:model` | Download the paper search model (`SEARCH_MODEL`, about 120 MB) into `SEARCH_MODEL_DIR` (`.models/`, git-ignored). Run once per machine, and at deploy time |
| `pnpm search:index` | Embed every paper and collection word now (the worker's `search` loop does it gradually, every 30 s) |
| `pnpm search:calibrate ["query" …]` | Read-only: how paper search understands and ranks queries on this database, with the model's raw scores. The evidence for the thresholds in `modules/search/papers/paper-search.ts` |
| `pnpm db:xp-backfill` | Pay the XP that activity from before migration 008 earns (lessons, courses, first right answers, quiz runs, passed course exams and chapter quizzes). Safe to rerun; never pays twice, sends no notifications |

## Layout

```
migrations/              SQL migrations (node-pg-migrate). Never edit one that has been applied.
src/
  app.ts                 Fastify app: plugins, /v1, the auth boundary, route modules
  server.ts              API process
  worker.ts              Worker process: media loop, outbox loop, papers loop, hourly maintenance
  config/env.ts          Environment variables, validated with zod
  db/                    Kysely instance, generated types, visibility rules, search expressions, pg error codes
  lib/                   auth hooks, crypto (derived keys, signed tokens), errors, pagination, outbox, audit,
                         rate limits, storage, TOTP, validation
  providers/             Email, push, Google sign-in and scholarly sources (OpenAlex, Semantic Scholar,
                         Hugging Face), each behind an interface; tests swap in fakes
  modules/<area>/        <area>.routes.ts (HTTP + validation) and <area>.service.ts (queries and rules)
  worker/                media.ts (sharp + ffmpeg), outbox.ts (event handlers), notify.ts, papers.ts
                         (paper ingestion and trend rank), maintenance.ts
test/                    Route tests through fastify.inject, worker run in-process
```

## Conventions

- **Versioned.** Every API route is under `/v1`.
- **Public ids only.** `id` fields are UUIDs; topics and fields are named by `slug`. Internal numeric ids never leave the server, and cursors are encrypted.
- **Auth.** Send `Authorization: Bearer <access_token>`. Access tokens last 15 minutes. `POST /v1/auth/refresh` swaps the refresh token for a new pair; each refresh token works once, and reusing one ends that session.
- **Visibility.** Blocks, private accounts, drafts, deleted items and suspended accounts are applied by `src/db/visibility.ts` in every query. Something you may not see returns 404.
- **Staff.** `/v1/admin/*` requires the moderator or admin role **and** two-factor sign-in.
- **Errors.** Always `{ "error": { "code", "message", "request_id", "details"? } }`. Clients branch on `code`, for example `USERNAME_TAKEN`, `TOO_MANY_ATTEMPTS`, `REFRESH_TOKEN_REUSED`, `MFA_REQUIRED`, `MEDIA_NOT_READY` or `VALIDATION_ERROR`.
- **Lists.** Paginated lists return `{ items, next_cursor }`. Pass `?cursor=…&limit=1–50` for the next page.
- **Eventually consistent.** Like and comment counts, notifications, push and email come from the worker, usually within a second. The app should show likes optimistically.

## Uploading media

1. `POST /v1/media/uploads { kind, purpose, mime_type, size_bytes }` returns `{ media: { id }, upload: { url, method, headers, expires_at } }`.
   - `purpose` is `post`, `avatar`, `learn` or `paper_figure`; `learn` and `paper_figure` are for admins only.
   - Limits: images (JPEG, PNG, WebP) up to 15 MB; videos (MP4, MOV, WebM) up to 150 MB, or 1 GB for learn videos.
2. `PUT` the file bytes to `upload.url` with the given headers. The link expires after 15 minutes.
3. `POST /v1/media/:id/complete`. The asset becomes `processing`.
4. Use the id:
   - posts: `POST /v1/posts { type: "reel", media_id }`; the post waits as `processing` and is published when the media is ready, with a `post_ready` notification;
   - learn items: `media_id` on create or update;
   - avatars: applied automatically when ready.
5. `GET /v1/media/:id` shows `status` (`processing`, `ready` or `failed`) and `error`.

What the worker does:

- **Images** become WebP variants: `thumbnail_url` (320), `url` (1080) and `full_url` (2048).
- **Videos** become an HLS ladder (`url` is the master playlist) plus a poster (`thumbnail_url`).
- Metadata such as GPS is stripped. Reels over 90 s fail.

## Endpoints (all under `/v1`)

**Auth and sessions**

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/signup` | `{ email, username, password, platform, app_version? }` → tokens + user. Sends a verification email. |
| POST | `/auth/login` | `{ login, password, platform }`. With 2FA on, returns `{ mfa_required, mfa_token }` instead of tokens. |
| POST | `/auth/login/mfa` | `{ mfa_token, code }` → tokens |
| POST | `/auth/google` | `{ id_token, platform }` → tokens (or the MFA challenge) |
| POST | `/auth/refresh` | `{ refresh_token }` → a new token pair |
| POST | `/auth/logout` | Ends this session |
| POST | `/auth/verify-email` | `{ token }` from the email |
| POST | `/auth/resend-verification` | |
| POST | `/auth/password-reset/request` | `{ email }`; always 202 |
| POST | `/auth/password-reset/confirm` | `{ token, password }`; signs out every device |
| GET / DELETE | `/sessions`, `/sessions/:id` | Signed-in devices; sign one out |
| PUT | `/sessions/current/push-token` | `{ push_token }` (FCM) |
| POST · POST · DELETE | `/me/2fa/setup`, `/me/2fa/enable`, `/me/2fa` | Two-factor sign-in |

**Account and people**

| Method | Path | Notes |
| --- | --- | --- |
| GET / PATCH / DELETE | `/me` | PATCH `{ display_name?, bio?, is_private? }`. DELETE `{ password }` starts deletion: hidden at once, purged after 30 days. GET (and sign-in responses) include `xp: { total, level, title }`, the alias shown |
| GET / PUT | `/me/interests` | `{ fields: [slug] }` from onboarding |
| GET | `/me/follow-requests` | Pending requests to a private account |
| POST / DELETE | `/me/follow-requests/:id/accept`, `/me/follow-requests/:id` | Accept / decline (`:id` = requester) |
| GET | `/me/blocks`, `/me/saved`, `/me/courses` | Active blocks (`blocked_at` = when the current block began), saved posts, courses in progress |
| GET | `/users/suggestions`, `/users/:id`, `/users/:id/posts`, `/users/:id/papers` | Profile has `follow_status`: `none`, `pending` or `accepted`, and `xp: { total, level, title }` (shown for private accounts too, like the counts) |
| PUT / DELETE | `/users/:id/follow` | Returns `{ status: accepted }`, or `pending` for a private account |
| PUT / DELETE | `/users/:id/block` | Hides both users from each other everywhere, ends follows. Unblocking keeps the row as inactive; blocking again reactivates it |
| POST | `/reports` | `{ target_type: user, post, comment or trail; target_id; reason; details? }`. The target must exist in that type's table and be visible to the reporter (a live comment in a visible thread; an active user), else `404`; reporting yourself is `400 SELF_REPORT` |

**Media and social**

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/media/uploads`, `/media/:id/complete` | See *Uploading media* |
| GET | `/media/:id` | Your upload's status |
| POST | `/posts` | `{ type, caption?, media_id?, topic? }`. `topic` (a topic slug) tags a reel with a concept, so Learn before reading can link it |
| GET / DELETE | `/posts/:id` | Delete is a soft delete, purged after 30 days. A post's `topic` (like a learn item's) is `{ slug, name, field }`, where `field` is the topic's learn area slug, or null |
| GET | `/feed`, `/reels` | Home (accepted follows) and Reels, newest first |
| GET | `/explore?field=` | Explore grid: published posts from public accounts, not the viewer's own, newest first. `field` keeps one learn area's posts (through each post's topic) |
| PUT / DELETE | `/posts/:id/like`, `/posts/:id/save` | |
| GET / POST | `/posts/:id/comments`, `/papers/:id/comments` | `{ body, parent_id? }` |
| GET / DELETE | `/comments/:id/replies`, `/comments/:id` | Deleted comments stay as `is_deleted` placeholders |

**Learn, Practice, Research**

Every endpoint that can pay XP returns `xp: { awarded, total, level, level_up }`; `level_up` is `{ level, title }` when the action reached a new level (the highest, if several), else null. Each thing pays once ever (undo and redo pays nothing more); `practice.answered` is capped per day. Amounts: `GET /v1/xp/rules`.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/topics?field=`, `/topics/:slug` | Each topic has its learn area, `field` (`{ slug, name }` or null; migration 007) |
| PUT / DELETE | `/topics/:slug/known` | "I already know this" |
| GET | `/learn-items?topic=&field=`, `/learn-items/:id` | `field` filters by learn area, through the item's topic. The single item adds `completed_by_me` (marked done, or reached in a course) and `html`, the page of an `interactive` or `diagram` lesson (null for other kinds; lists leave it out) |
| PUT / DELETE | `/learn-items/:id/complete` | Completed lessons and notes (course progress also marks the steps it reaches). PUT returns `xp` (below); undoing keeps the XP |
| GET | `/courses?field=`, `/courses/:id` | With `my_progress` and the course's learn area `field`. The single course also has `chapters`: runs of steps on one concept, each `{ n, topic, first_step, last_step, quiz }`, where `quiz` is the chapter's quiz shaped as in `/quizzes`, or null (a concept that fills two chapters has its quiz after the later one); and `exam`: its published exam, taken after the whole course, or null. A quiz whose questions are all drafts is left out of both |
| PUT | `/courses/:id/progress` | `{ last_position }`; the last step marks the course completed. Returns `xp`: each step reached, halfway (2 steps or more) and the finish pay once |
| PUT / DELETE | `/courses/:id/complete` | A free outside course (`external_url`): "I finished this" → `{ id, completed_at, xp }`; it then shows in `/me/courses`. Our own courses → `400 NOT_EXTERNAL`. Undoing keeps the XP |
| GET | `/practice/questions?topic=&field=&course=&mode=&ids=&limit=` | Random; no answers. Filters combine (AND). `field` draws from every topic of one learn area. `course` (a course id): the topics of its published lessons; an unknown or unpublished course gives none. `mode=mistakes`: questions whose latest answer by the viewer is wrong, latest wrong answer first. `mode=recent`: the topics `/me/practice/modes` lists. `ids` (comma-separated, 1 to 20 different ids): exactly those that are published, in that order, ignoring `limit`; a repeat keeps its first place; a malformed id, none, or more than 20 → `400`. Each question has `answer_format`: `number` (a plain-number short answer, for a number keyboard), `text`, or null for multiple choice |
| GET | `/practice/topics?field=` | Concepts to practise → `{ items: [{ slug, name, field, question_count, attempts, correct }] }`: topics with published questions, by name; `attempts` and `correct` are the viewer's answers to that topic's questions (all time) |
| GET | `/me/practice/modes?field=` | → `{ recent: { topics, question_count }, mistakes: { question_count } }`. Recent topics: up to 5 with published questions, studied in the last 14 days (a lesson marked done, or a step reached in a course, at the course's last progress update), most recent first. The counts are what `mode=recent` and `mode=mistakes` serve. `field` narrows both |
| POST | `/practice/questions/:id/answer` | `{ answer, quiz_attempt? }` → `{ correct, correct_answer, explanation, xp }`; recorded. Answers match ignoring case and extra spaces; a plain-number short answer also ignores the decimal separator (`3,5` = `3.5`). With `quiz_attempt` (a run's id) the answer belongs to that run: once per question (`409 ALREADY_ANSWERED`), in its quiz (`400 NOT_IN_QUIZ`), while open (`409 QUIZ_ATTEMPT_FINISHED`), and before a timed run's `deadline_at` plus 15 s (`409 QUIZ_TIME_UP`) |
| GET | `/me/practice/history?result=right\|wrong` | The viewer's answers, newest first; each adds the question's `correct_answer` and `explanation` |
| GET | `/me/practice/stats` | Accuracy overall and per topic, `streak_days`, and `week: { attempts, correct }` (the last 7 days, rolling) |
| GET | `/quizzes?kind=&topic=&field=&course=`, `/quizzes/:id` | Concept quizzes (`kind=concept`, by `topic`), chapter quizzes (`kind=chapter`, the quiz after one chapter of a course) and course exams (`kind=course`); `course` gives a course's exam and chapter quizzes, which show only while the course is published. `field` matches a concept quiz's topic area or a chapter quiz's or exam's course area. Each has `kind`, `topic`, `course` (`{ id, title, field, completed_by_me }` or null), `pass_percent`, `time_limit_seconds` (null = untimed), `question_count`, and `my_best`: the viewer's best finished run (passed first, then most right, then earliest) as `{ correct, total, passed, finished_at }`, or null |
| POST | `/quizzes/:id/attempts` | Starts a run → `201 { id, quiz_id, started_at, deadline_at, time_limit_seconds, pass_percent, question_count }`. A timed quiz fixes `deadline_at` now; staff changing the limit later doesn't move it. `400 EMPTY_QUIZ` without published questions. 20 a minute per user |
| POST | `/quiz-attempts/:id/finish` | Scores the run on the server (unanswered = wrong) and judges it against the pass mark → `{ id, quiz_id, started_at, deadline_at, finished_at, question_count, answered_count, correct_count, passed, pass_percent, xp }`. Allowed after the deadline. Pays `quiz.completed`, `quiz.perfect` and, for a course exam, `course_exam.passed`, each once per quiz. Again returns the same result, paying nothing |
| GET | `/me/quiz-attempts?quiz=` | Finished runs, newest first, each with `passed` |
| GET | `/me/xp` | `{ total, today, level, next_level (with xp_to_go) or null, progress (0–1), title, title_is_automatic }` |
| GET | `/me/xp/events` | XP history, newest first: `{ id, rule, name, name_bn, amount, note, target: { type, id, title } or null, created_at }` |
| GET · PUT | `/me/titles`, `/me/title` | The aliases held → `{ items, displayed, automatic }`. PUT `{ title: slug or null }` shows one (null = the current level's); one not held is `400 TITLE_LOCKED` |
| GET | `/levels`, `/xp/rules` | The ladder (each level's `min_xp` and alias, en and bn); the ways to earn XP and how much |
| GET | `/fields`, `/fields/:slug/roadmap` | Fields are the learn areas (one set of chips for Research, Learn, Practice and Explore), in `position` order |
| GET | `/papers?field=&q=&interests=true&sort=trend\|newest` | Default order is the trend rank kept by the worker. `q` searches title, authors and the cards' questions and key idea in English and Bangla |
| GET | `/papers/search?q=&field=&exact=true&limit=&cursor=` | Paper search by meaning and words, English and Bangla: typos corrected (applied only when the query as typed finds nothing; `exact=true` searches as typed), words widened by family, acronyms, synonyms and the model's nearest words. Each item is a paper card plus `match: { kind: exact\|related\|meaning, highlight }`; `query` says what was searched: `{ text, original, corrected, did_you_mean, related: [{ term, from, source }], semantic }`. `q` up to 200 characters (`-word` excludes). Cursor pages through one ranking kept for a minute. 60 a minute per user (a new query runs the model) |
| GET | `/papers/search/suggest?q=&field=` | As-you-type: `{ completions: [{ text, kind: phrase\|word\|correction }], papers: [{ id, title, field }], correction }`. `q` 2–100 characters; a trailing space means the last word is finished. From memory, no model call |
| GET | `/papers/:id` | Adds `cards` (`en`, `bn`: `{ source, updated_at, sections, figures, explainer, section_videos }`; `explainer` is the overview video or null, `section_videos` maps a brief section (`problem`, `method`, `data`, `results`, `limits`) to its Breakdown video, ready ones only), `links` (`open_url`, `pdf_url`, `code_url`), metadata, and `my_reading` (step and private note) |
| GET | `/papers/:id/learn-first` | `ready` / `total`, `ai_suggested`, and per topic `label`, `why`, `link` (lesson, note, quiz or reel), `known`, `done` |
| GET | `/papers/:id/related`, `/papers/:id/lineage?limit=3` | Related by shared topics; lineage = `builds_on` and `built_on_by` with citation `intent` |
| PUT / DELETE | `/papers/:id/save` | Bookmark |
| PUT | `/papers/:id/reading` | `{ step: 0–3 }` (Explored, Studied, Reproduced); lowering clears the later steps |
| POST | `/papers/:id/mark-read` | Step 1, never lowering a higher step |
| PUT | `/papers/:id/note` | `{ note }`, at most 400 characters, private |
| GET | `/me/papers/up-next`, `/me/papers?list=saved\|read` | Up next = the earliest saved paper not yet read |
| GET | `/me/reading/stats`, `/users/:id/reading` | Explored / studied / reproduced, this month and in total |
| GET / DELETE | `/me/research-outputs`, `/research-outputs/:id` | Saved AI maps and roadmaps, reopened from the stored row |
| GET | `/trails?field=&lang=`, `/trails/:id`, `/users/:id/trails` | Reading paths users made |
| POST · PATCH · DELETE | `/trails`, `/trails/:id` | `{ title, description?, lang, field?, items?, publish? }` |
| PUT | `/trails/:id/items`, `/trails/:id/status` | `{ items: [{ paper_id, note? }] }`; `{ status: draft or published }` (at least 2 papers) |
| PUT / DELETE | `/papers/:id/status` | Prototype 2 tracker (`saved`, `reading`, `completed`), kept as it was |

**Across the app**

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/notifications`, `/notifications/unread-count` | |
| POST | `/notifications/:id/read` | |
| GET | `/search?q=&type=&limit=` | Grouped; private posts, drafts and blocked users are never included. The last word also matches as a prefix (`atten` finds "Attention"), except in a quoted phrase, an `or` or a `-word` search. Topics and courses carry their learn area `field`. Papers come from the paper search engine, so 60 a minute per user |
| GET | `/search/suggest?q=` | Autocomplete, at least 2 characters. Topics, papers and courses carry their area's slug as `field` |
| GET | `/app/config` | `{ min_version: { android, ios } }`, no sign-in needed |

**Admin panel (2FA required)**

| Role | Method | Path |
| --- | --- | --- |
| moderator+ | GET | `/admin/reports?status=open` (oldest first, with a target preview) |
| moderator+ | POST | `/admin/reports/:id/resolve { action: dismiss, remove_content or suspend_user }` |
| admin | GET · POST · PATCH | `/admin/papers`, `/admin/courses`, `/admin/learn-items`, `/admin/questions`, `/admin/quizzes` (lists take `?status=`), and `GET /admin/<type>/:id` for the preview. A learn item of kind `interactive` or `diagram` takes `html` (its page; the contract is in `demo/artifacts/README.md`) instead of media. A quiz has a `kind`, fixed once created (`400 QUIZ_KIND_FIXED`): `concept` with an optional `topic` and no course (`400 CONCEPT_WITH_COURSE`); `chapter` with `course` and `topic`, a concept the course's lessons teach (`400 CHAPTER_TARGETS`, `400 TOPIC_NOT_IN_COURSE`; one live quiz per chapter, `409 CHAPTER_HAS_QUIZ`); or `course`, that course's exam (one live exam per course, `409 COURSE_HAS_EXAM`; never with a topic, `400 EXAM_WITH_TOPIC`). Without `kind`, a quiz with a course is its exam and any other a concept quiz. Not on an outside course (`400 EXTERNAL_COURSE`). Plus `pass_percent` (1 to 100, default 70) and `time_limit_seconds` (60 to 10,800, or null). `GET /admin/quizzes` also takes `?kind=&course=` |
| admin | PUT · DELETE | `/admin/<type>/:id/status { status: draft, published or archived }`, `/admin/<type>/:id` |
| admin | POST · PATCH · DELETE | `/admin/topics[/:slug]`, `/admin/fields[/:slug]`. Topics and courses take `field` (a learn area slug, or null to unfile) |
| admin | PUT | `/admin/courses/:id/items { item_ids }`, `/admin/quizzes/:id/questions { question_ids }`, `/admin/papers/:id/prerequisites { topics }` or `{ items: [{ topic, label?, why?, link?, suggested_by? }] }`, `/admin/fields/:slug/roadmap { steps }` |
| admin | POST | `/admin/papers/import { field, arxiv_id or doi }` (draft; the worker fills metadata), `/admin/papers/:id/sync` (queue a refresh) |
| admin | GET · PUT · DELETE | `/admin/papers/:id/cards`, `/admin/papers/:id/cards/:lang` (`en` or `bn`). PUT `{ source?, sections: { <section>: string[] } }` with sections from `PAPER_SUMMARY_SECTIONS` (`key_idea`, `problem`, `research_gap`, `questions`, `contributions`, `method`, `data`, `findings`, `evaluation`, `limitations`, `applications`), each within its item limit; a sent section replaces its items, `[]` clears it, unsent sections stay. Unknown keys are a 400. The paper's summary fields (`research_questions`, `main_idea`, `results`…) in `/admin/papers` read and write the English card's sections; their `figures` input is gone (use the figure routes) |
| admin | GET · POST · PATCH · PUT · DELETE | `/admin/papers/:id/figures` (GET, POST), `/admin/papers/:id/figures/:figureId` (PATCH, DELETE), `/admin/papers/:id/figures/order` (PUT `{ ids }`, every figure once). POST `{ media, label, page?, reuse_basis, sections?, texts: { en: { caption, explanation? }, bn? } }`: `media` is a ready upload with purpose `paper_figure` (`400 UNKNOWN_REFERENCE`, `400 MEDIA_NOT_READY`, `409 ALREADY_EXISTS`), at most 20 per paper. `reuse_basis` is `open_licence`, `permission` or `demo_only`; `demo_only` is refused (`400 DEMO_ONLY`) and never served in production. DELETE also deletes the image. Each figure shows in `GET /v1/papers/:id` under `cards.<lang>.figures`, with that language's text (English when missing) |
| admin | PUT · DELETE | `/admin/paper-edges { citing_paper_id, cited_paper_id, intent }`: the only way to mark a citation `contrasting` |
| admin | GET · PUT | `/admin/users?q=`, `/admin/users/:id/status`, `/admin/users/:id/role` |
| admin | GET · PATCH | `/admin/xp/rules`, `/admin/xp/rules/:code { name?, name_bn?, xp?, daily_cap?, is_active? }` (`staff.grant` takes no amount: `400 STAFF_GRANT_AMOUNT`) |
| admin | GET · POST · PATCH | `/admin/titles`, `/admin/titles/:slug { name, name_bn, description?, description_bn? }`: aliases to grant by hand, and renames (level ones too; the slug stays). Never real roles or credentials |
| admin | POST | `/admin/users/:id/xp { amount (±10000, not 0), note }` → `201 { xp }`; never below 0 (`400 XP_BELOW_ZERO`) |
| admin | PUT · DELETE | `/admin/users/:id/titles/:slug`: grant (the user is notified) or revoke a staff alias; level aliases → `400 LEVEL_TITLE` |
| admin | GET | `/admin/audit-log` |

**Outside `/v1`**

| Path | What |
| --- | --- |
| `GET /health` | Database check |
| `PUT /storage/raw/:token` | Development stand-in for a presigned S3/R2 upload |
| `GET /media/public/…`, `GET /media/s/:token/…` | Development stand-in for the CDN (public and signed media) |
| `GET /.well-known/assetlinks.json`, `GET /p/:id`, `/papers/:id`, `/courses/:id` | Android App Links and share-link fallback (set `ANDROID_PACKAGE_NAME`) |

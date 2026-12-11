# Prototype 2: implementation notes

Nov 22, 2026

The Prototype 2 backend is built from `docs/Prototype 2 — Features, Database, Security & Efficiency.md`. This file records:

- the decisions made where that doc left a choice open, and why;
- what is **not** built yet, why, and the exact steps to finish each item.

The API reference is in `apps/api/README.md`.

## Contents

1. [What was built](#1-what-was-built)
2. [Decisions](#2-decisions)
3. [Deferred work: install later](#3-deferred-work-install-later)
4. [Deferred work: product and hardening](#4-deferred-work-product-and-hardening)
5. [Known limitations to keep in mind](#5-known-limitations-to-keep-in-mind)
6. [Breaking changes from Prototype 1](#6-breaking-changes-from-prototype-1)

---

## 1. What was built

| Area | Built |
| --- | --- |
| Database | The doc's appendix migration (30 tables) unchanged, plus a backfill migration and one migration of additions (§2.1). Tested on Prototype 1 data, up and down. |
| Security | Access tokens (15 min) and rotating refresh tokens (30 days, sliding) with reuse detection. Sessions per device: list, sign out one. Public UUIDs everywhere. Encrypted cursors. Object-level visibility in one shared layer. Signed upload and media URLs. Request ids in every error. No tokens or emails in logs. HSTS in production. Per-IP and per-user rate limits. Per-account growing delays after failed sign-ins. Argon2id. |
| Account | Email verification, password reset (with "if that email exists"), Google sign-in, account deletion with a 30-day purge, two-factor sign-in (TOTP; required for staff), onboarding interests. |
| Social | Private accounts with follow requests, block, report, saved posts, soft-deleted posts and comments ("[deleted]" placeholders), stored like and comment counters, share URLs. |
| Video and images | Upload slot → direct upload to storage → complete → worker: ffprobe check, 90 s reel limit, HLS ladder (360p–1080p, H.264 + AAC), poster, WebP image variants, metadata (GPS) stripped → ready → post published + "post is live" notification. |
| Learn and Practice | Drafts → published → archived. Course progress, practice history with accuracy and streak, quizzes. Practice modes (mistakes, recently studied, by course, a given list), concepts with counts, filtered history (§2.15). Course exams, pass marks and timed runs (§2.17). A quiz after every chapter of a course (§2.21). |
| XP, levels and aliases | XP for lessons, course progress and finishes (ours and free outside courses), practice and quizzes, each paid once; 13 named levels; aliases users unlock and show; quiz runs scored on the server; staff tuning and grants (§2.11). |
| Research | Drafts and publishing, related papers, interest filter, roadmaps of published papers only. |
| Admin panel API | CRUD for all team content with drafts, preview, publish and archive. `created_by` and `updated_by` on content, and an audit log of every admin action. Reports queue with resolve actions (dismiss, remove content, suspend). Account status and staff roles. |
| Worker | Separate process (`pnpm worker`) with three loops: media processing, the outbox (counters, notifications, push, email) and hourly maintenance (account purge, deleted-post purge, counter repair, clean-up). |
| Across the app | Search with the new visibility rules, autocomplete, the `/v1/app/config` minimum-version endpoint, Android App Links file and share-link fallback, ETags and compression. |
| Tests | 34 route tests through `fastify.inject`, including the real ffmpeg and sharp pipeline. |

## 2. Decisions

### 2.1 Database

| Decision | Why | Consequence / later |
| --- | --- | --- |
| The appendix SQL is migration `…001` **unchanged**, except its `BEGIN`/`COMMIT` | node-pg-migrate already wraps each migration in a transaction; a `COMMIT` inside it would commit early | None |
| Kept `gen_random_uuid()`, did not switch to `uuidv7()` | `uuidv7()` exists only on PostgreSQL 18; the production version isn't fixed yet, and `gen_random_uuid()` works on 13+ | When production is known to run PG 18, a migration can change the column defaults to `uuidv7()` (better index locality). Existing ids stay valid. |
| Migration `…002` finishes the appendix's "after backfill" steps: slugs `NOT NULL`, post media moved into `media_assets`, `posts.media_url` and `duration_seconds` dropped, `CHECK (type = 'text' OR media_id IS NOT NULL)` | The doc says to do it after the backfill; doing it now means only one source of truth for media | Prototype 1 post media becomes `provider = 'legacy'` assets whose `playback_key` is the old URL, returned unchanged. Prototype 1 never shipped, so no real files are affected. |
| `learn_items_check` now allows `media_url` **or** `media_id` | A learn item can use the new pipeline (`media_id`) or an outside link (`media_url`); the old check required `media_url` | — |
| Migration `…003` adds `sessions.public_id`, `users.totp_secret`, `users.totp_enabled_at` and four indexes | The API needs to name a device session ("sign out of this device"), and tokens carry it, without exposing numeric ids. Two-factor sign-in is required for staff but has no columns in the appendix. | `totp_secret` is AES-256-GCM encrypted with a key derived from `APP_SECRET` |
| ~~Follower counts are still counted with `COUNT(*)`~~ Superseded by migration `…004` (§2.6) | — | — |

### 2.2 Security and auth

| Decision | Why | Consequence / later |
| --- | --- | --- |
| One `APP_SECRET`; separate keys derived with HKDF for JWTs, cursors, upload links, media links, MFA tokens and TOTP secrets | One secret to manage; a leaked key for one purpose can't forge another | Rotating `APP_SECRET` signs everyone out and breaks media links: plan it as a migration |
| Refresh token = `<session public id>.<secret>`; only the secret's hash is stored; rotation is a compare-and-swap | Lets the server spot reuse of an old token and revoke that session, as the doc requires | Two refreshes racing with the same token (a flaky retry) revoke the session; the app should serialize refreshes |
| Each request checks that its session is live and the account is active (one indexed query) | Signing out a device, suspension and deletion take effect at once, not after 15 minutes | One extra query per request; cache it in Redis when Redis is installed |
| Access tokens carry public ids only (`sub` = user, `sid` = session) | A decoded token must not reveal row counts | — |
| Pagination cursors are encrypted | They contain the internal id tie-breaker | — |
| Google sign-in uses `jose` against Google's public keys and checks issuer, audience and expiry | Same checks as Google's library with less code | Set `GOOGLE_CLIENT_IDS` (Android, iOS and web client ids) |
| A verified Google email is linked to an existing account with the same email | Google is authoritative for its verified emails; avoids duplicate accounts | Common practice; revisit if other providers are added |
| Google-only accounts get a username from the email's local part (plus digits if taken) | The doc has no username step for Google sign-up | No "change username" feature exists yet |
| Two-factor sign-in is TOTP (authenticator apps), written in-house (RFC 6238, about 60 lines) | Required for admins and moderators; TOTP needs no paid service | No recovery codes and no replay guard yet (§4) |
| Staff routes require role **and** two-factor sign-in; without it they return `403 MFA_REQUIRED` | The doc: "Admins and moderators must use two-factor authentication" | The seeded admin must call `POST /v1/me/2fa/setup` and `/enable` once |
| Failed-sign-in delays are kept per account in memory | No Redis yet | Per process, reset on restart (§3.1) |
| Login always runs argon2, against a dummy hash when there is no account | Response time doesn't reveal which accounts exist | — |
| Password reset revokes every session | A reset usually means the account may be compromised | — |
| Deleted accounts can't sign in or be restored during the grace period | The doc doesn't ask for restore; it adds a user-facing state to design | Add "cancel deletion" if wanted (§4) |
| Errors carry `request_id`; the `x-request-id` header is always set; client-sent request ids are ignored | Support can match a user's error to the logs; clients can't spoof log ids | — |
| Logs redact the tokens in `/storage/raw/<token>` and `/media/s/<token>/…`; no emails or bodies are logged | "Logs never contain passwords, tokens or full email addresses" | Keep the redaction when adding routes with tokens in the path |

### 2.3 Media

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Self-hosted pipeline** (FFmpeg worker + local disk), behind a `Storage` interface | Runs locally with no accounts; the doc keeps `media_assets` provider-neutral so a managed service can replace it later | §3.3 covers moving to S3/R2 + CDN, or to Mux, Cloudflare or Bunny |
| Local storage has a `raw/` area (private) and `processed/` (`public/…` unsigned, `posts/…` signed only) | Matches the doc's private raw bucket and CDN-served processed files | — |
| The API process serves `PUT /storage/raw/:token` and `GET /media/…` in development | Stands in for S3 presigned PUTs and the CDN. Bytes still never go through the API routes themselves | In production these routes are replaced by the real bucket and CDN URLs |
| A media asset's `processing` status is the worker's queue; there is no extra outbox event for "uploaded" | Simpler, no duplicate state; the worker polls `media_assets` | — |
| Post media URLs are signed: about 24–48 h for public accounts (cacheable), 1–2 h for private ones | The doc: private content uses signed URLs that expire within hours. One signature covers an asset's folder, so HLS segments resolve too | When an account turns private, links already handed out keep working until they expire |
| Avatars, learn media and paper figures are public, unsigned and `immutable` | They are public content; stable URLs can be stored in `users.avatar_url` and `papers.figures` | Keys contain unguessable UUIDs |
| An upload with purpose `avatar` becomes the avatar once processed; older avatar files are deleted | Saves an extra call. The doc has no avatar media column | — |
| Ladder by the short side: 360/540/720/1080, never upscaled; smaller sources keep their size | Portrait reels and landscape videos both fit | 1080p is only made from 1080p sources |
| The raw original is deleted after processing, success or failure | It holds GPS and camera metadata; nothing needs it afterwards | Re-encoding later means re-uploading |
| A failed asset is final; the app uploads again | Transient worker crashes also mark it failed instead of retrying forever | Add bounded retries if crashes turn out to be common |
| Learn videos are capped at 20 minutes (`LEARN_VIDEO_MAX_SECONDS`); reels at 90 s | The doc says learn videos run 3–4 minutes; 20 minutes leaves room | Constants live in `packages/shared` |
| Resumable or multipart uploads are not built | The local stand-in takes one PUT. S3/R2 give resumable multipart uploads natively | Comes with §3.3 |

### 2.4 Worker and outbox

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **No Redis.** The worker reads `outbox_events` and `media_assets` from Postgres | The doc's design needs no Redis for this; Redis isn't installed | §3.1 |
| **One worker process**, enforced with a Postgres advisory lock | No double processing without lease columns | Scaling out needs leases (§3.2) |
| Each event's database work and its "processed" mark commit together; push and email run after commit, best effort | Counters and notifications are exactly once; side effects never roll back data | A failed push or email is logged, not retried |
| ~~Counters are recounted, not incremented~~ Superseded by migration `…004`: counters move by ±1, exactly once per event (§2.6) | — | Counts are still a few seconds behind the action, so the app shows optimistic counts |
| Notifications moved from the request to the worker (`follow`, `follow_request`, `like`, `comment`, `reply`, `post_ready`) | The doc: workers update notifications and push | They appear within about a second, once the worker runs |
| `search.sync` events are written for searchable changes (users, posts, topics, learn items, courses, papers), with no consumer yet | The outbox should already record what the Elasticsearch indexer will need | The worker marks them processed and maintenance deletes them after 30 days. The indexer starts with a full rebuild anyway (§3.4) |
| Events failing 10 times stay unprocessed for inspection | Dead-letter without an extra table | Add an alert on `attempts >= 10` (§4) |
| Hourly maintenance: purge accounts deleted over 30 days ago, purge posts soft-deleted over 30 days ago, repair counters, delete abandoned uploads, old sessions, used codes and processed events over 30 days old | The doc's purge job and nightly repair | Each job is safe to repeat |
| Purge keeps the user's comments as empty `[deleted]` rows | The thread survives (the doc's goal) and the text is gone (privacy) | — |
| Development email goes to files in `DEV_MAIL_DIR`; SMTP when `SMTP_URL` is set (works with the Hostinger mailbox) | Real sending needs only a URL | — |
| Push uses a logging stand-in | FCM needs a Firebase project and service account | §3.5 |

### 2.6 Efficiency pass (migration `…004`, 23 Nov 2026)

Review of every table for rows that are deleted and recreated, and for work repeated on every read or event.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Likes are toggle rows.** `post_likes.is_active` (+ `updated_at`). Unlike sets it false; like upserts and reactivates the row | Delete + insert made every like → unlike → like send a new notification and push. With one row per user and post, the API can tell a first like from a re-like (`xmax = 0` on the upsert) | Only the first like ever notifies. Like and unlike write an event only when the state really changes. Inactive rows stay until the user or post is purged |
| `is_active` and `updated_at` are in **no index**; `post_likes (post_id)` is unchanged | A toggle is then a HOT update with no index writes, where delete + insert wrote two index entries. The full `(post_id)` index still serves the post cascade and the repair job | Counting active likes reads the heap, but only the hourly repair job counts likes now |
| **Follows are toggle rows.** A third status `inactive` (unfollowed, withdrawn, declined, or ended by a block) plus `follows.updated_at` | Same re-notification problem as likes. A status value instead of a boolean keeps every `status = 'accepted'` privacy check correct with no change | Only the first follow ever notifies, requests included: a request re-sent after a decline shows in the requests list (ordered by `updated_at`) without a new alert. The API reports `inactive` as `none`. Block ends follows as `inactive` too, so block → unblock → follow can't re-notify |
| **Counters move by ±1** instead of being recounted | A recount read every like and every comment of the post on each event: O(n) on a busy post | Exactly once is guaranteed by the worker **claiming** each event (`UPDATE … SET processed_at … WHERE processed_at IS NULL`) in the same transaction as its work, so even a second worker can't double-apply. Moderation emits `comment.deleted` only for a live comment. The hourly repair job still fixes drift from paths with no event (account purges) |
| **Stored `users.follower_count` and `following_count`**, moved by a new `follow.changed` event (`delta` ±1) | The Prototype 2 doc asks for stored follower counts. Profiles ran two `COUNT(*)`; "people to follow" counted followers for every active user before sorting | `users_suggest_idx (follower_count DESC, id DESC) WHERE status = 'active'` serves suggestions in index order. Counts are seconds behind, like post counters. Every path that starts or ends an accepted follow emits the event: follow, accept, going public, unfollow, block |
| Saving interests writes only the difference | `setInterests` deleted and re-inserted every `user_fields` row on each save | — |
| `notifications_unread_idx (user_id) WHERE NOT is_read` | The unread badge runs on every app open and scanned all of a user's notifications | The query is written as the literal `NOT n.is_read` so it matches the index predicate |
| Dropped the Prototype 1 index `posts (created_at DESC) WHERE type = 'reel'` | `posts_reels_idx` covers the same order with the filters the reels query uses; the old one was only a write cost | — |
| **Not** turned into toggle rows: `saved_posts`, ~~`blocks`~~ (superseded by migration `…006`, §2.9); `user_papers` and `course_progress` already upsert | Re-creating them has no side effects, so a toggle would only add a filter to every read. A re-save must move the post to the top of the list, which rewrites the indexed `created_at` anyway | Revisit if saving gains a side effect (e.g. "X saved your post") |
| Verified on a throwaway cluster | The local database rejects the `.env` credentials, so migrations `…004`–`…005` were run on a temporary PostgreSQL 18 cluster (`E:\PostgreSQL\bin`, port 55432, scratch directory) | Up, down and up again pass; all tests pass; `src/db/types.ts` is the real `kysely-codegen` output. Still run `db:migrate` on the dev database once its password is fixed |

### 2.7 Research tab, Group A (migration `…005`, 23 Nov 2026)

What was checked against the Group A spec (A1–A7, A9, A10, A13), and what was added. Everything is additive: the Prototype 2 research tables, columns and endpoints stay as they were.

| Feature | Already there | Added |
| --- | --- | --- |
| A1 collection, chips, trend order | Papers in a field; newest-first list | Scholarly metadata on `papers`, `fields.position` (chip order), the ingestion worker, `trend_rank` and `?sort=trend` (default) |
| A2 search | English full text on title + main idea | `paper_cards` (EN and BN), `papers.search_vector` over title, authors and both card questions, a `bangla` search configuration |
| A3 save, Up next | `saved` was a tracker status | `paper_saves`; `GET /me/papers/up-next` |
| A4 three steps, private note | saved / reading / completed | `reading_passes` (step 0–3, per-step times, 400-character note); monthly counts |
| A5 My papers | — | `GET /me/papers?list=saved\|read`; `research_outputs` and its read endpoints |
| A6 lineage | "Related" by shared topics | `paper_edges` with intent, filled from Semantic Scholar and OpenAlex; `GET /papers/:id/lineage` |
| A7 reading paths | Staff roadmap, one per field | `trails`, `trail_items`; reports and moderation cover them |
| A9 discussion | **Complete**: `comments.paper_id`, reports, blocks, rate limits, cursors, moderation queue | Nothing |
| A10 open the original | `paper_url` | `pdf_url`, `arxiv_id`; `links.open_url` on the paper |
| A13 Learn before reading | Prerequisite topics with their learn items | Label, why, typed link, AI-suggested flag on `paper_prerequisites`; `user_known_topics`; `learn_item_completions`; `posts.topic_id`; computed `done`, `ready`/`total` |

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Ingestion runs only in the worker** (`src/worker/papers.ts`, sources in `src/providers/scholarly.ts`) | The spec's hard rule: the app never calls a scholarly API | A `papers` loop syncs up to 10 due papers a minute (new, queued, or older than 7 days), reads Hugging Face daily papers every 6 hours, then re-ranks. `PAPER_SYNC_ENABLED=false` turns it off; maintenance still re-ranks hourly |
| Staff edits win over sources | A curated collection: the team's title or venue must not be overwritten | Descriptive fields are filled only when empty; citation count, TLDR and ids are refreshed every time. An import starts with an empty title, which the first sync fills |
| Papers are added by `POST /admin/papers/import { arxiv_id or doi }` as drafts | Curation stays with the team; no network call in the request | Auto-discovering new papers from Hugging Face into a review queue is deferred (§4) |
| **Semantic Scholar has no "supporting" or "contrasting" intent** | Its labels are `background`, `methodology` and `result` (checked against the live API). The spec's three values can't be filled from it without guessing | We store S2's labels in `s2_intents` and map without inference: methodology → supporting, background → background, result alone → unknown (`NULL`). **Contrasting is set only by staff** (`PUT /admin/paper-edges`); the worker never overwrites a staff edge's intent |
| Edges only between papers in our collection | Every lineage row must be tappable | Built from each paper's own references (S2, then OpenAlex `referenced_works`), so every pair in the collection is found without fetching citation lists. Notable citing papers outside the collection are not shown |
| Trend rank: Hugging Face trending (last 14 days, by upvotes) first, then citations, then newest | The spec takes trend from HF, but classics are never on HF daily papers and still need an order | One dense rank 1..n, stored, so the list is a cheap keyset page (`fetchRankedPage`) on `papers_trend_idx` (since `…006`: `paper_metrics_trend_idx`, §2.9) |
| "New" = published within 30 days (`PAPER_NEW_DAYS`) | A derived flag needs no clean-up job | Uses `published_on` from OpenAlex, or staff |
| One field per paper | The demo filters by a single `paper.topic`; fields already are the chips | Multi-chip membership waits until a paper really needs two chips |
| ~~`paper_cards` per language; the Prototype 2 summary columns stay on `papers`~~ Superseded by migration `…006` (§2.9): the summary now lives only in the English card | The spec searches `question.en` and `question.bn`; existing columns must stay | The English card was backfilled from those columns. New content goes into cards; the old columns are left as they are |
| Search document is a stored `tsvector` maintained by the SQL function `refresh_paper_search` | It combines two tables (paper and cards), which an expression index can't | Called in the same transaction as every paper or card change, and after each sync. The old title + main idea expression index was dropped |
| **`bangla` = PostgreSQL's `simple` configuration** | PostgreSQL ships no Bangla stemmer | Lower-casing only, no stemming. How Bangla words split depends on the server's locale; with a C locale every Bangla letter and sign is kept in the word. Swap in a real Bangla dictionary later without changing queries |
| Separate `paper_saves` and `reading_passes`; `user_papers` kept unchanged | Save and reading progress are independent in the spec; the old tracker endpoints stay | Both new tables were backfilled from `user_papers` (all saved; reading → Explored, completed → Studied). Writes to the old endpoints don't reach the new tables: the app should use the new ones, and `user_papers` can be dropped once no client calls `/papers/:id/status` |
| Lowering a step clears the later step times | "14 explored this month" must not count steps the user took back | CHECK constraints keep step and times consistent |
| Concepts are our `topics` | `topics` already link learn items, questions, quizzes and prerequisites | `user_known_topics` is the spec's `user_known_concepts`; reels get `posts.topic_id` |
| Prerequisite links are three nullable FKs (learn item, quiz, reel), at most one set | Typed links with real foreign keys instead of a polymorphic id | Lesson vs note is the learn item's kind (video vs text/image). A deleted target sets the link to NULL |
| Done is computed, never stored | The spec | Lesson or note: in `learn_item_completions` (course progress also writes it). Quiz: every published question has an attempt. Or "I already know this" |
| `research_outputs` holds Group C results; only read, list and delete exist | Group C tools aren't specified yet | Reopening reads the row: no AI, no allowance |
| Trails: any user can make one; publishing needs at least 2 papers; visibility follows the author like posts | Gives creators something to make; a one-paper path isn't a path | Reports and the moderation queue cover trails (`remove_content` sets `removed`) |
| A9 comment upvotes not built | The spec puts them with Paper Clubs (A15) | Add with A15 |

### 2.8 Auth switched off during development (24 Nov 2026)

The owner's call: sign-in, permissions and password flows are tested **last**, so building and testing the mobile app and admin panel isn't slowed by tokens and two-factor codes. The auth code stays built and tested; it is bypassed, not removed.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| `DEV_AUTH_BYPASS=true` makes a token-less request act as `DEV_AUTH_USER` (default `admin`) or the `x-dev-user` username, counted as two-factor signed in (`lib/auth.ts`) | One switch on the server instead of auth-free code paths in every route; staff checks, visibility rules and rate limits still run as that user | Clients can skip the sign-in screens and token refresh until the end |
| A request **with** a token still uses real auth | Sign-in flows stay testable at any time | — |
| One long-lived session per dev user (`sessions.app_version = 'dev-bypass'`, platform `web`) | Routes that need a session (sign out, push token, device list) keep working | These rows show up in the device list; the hourly clean-up removes them a year after creation, or when revoked |
| The API refuses to start with the bypass on in production (`config/env.ts`) | A forgotten flag must not ship | — |
| The seed adds `learner1` and `learner2` (password `devpassword`) outside production | Social flows need two ordinary accounts | — |
| Off in tests by default; `test/auth.test.ts` covers it switched on | The existing tests keep testing real auth | — |

**Turning auth back on (end of development):** set `DEV_AUTH_BYPASS=false`; build the mobile sign-up, sign-in, refresh (one at a time, §2.2), password reset, email verification and Google screens, and the admin panel's sign-in plus 2FA setup; run the `security-review` pass; then delete the bypass (`devAuthContext` in `lib/auth.ts`, the two env vars, the test block and the seeded dev users) before the first release build.

### 2.9 Database refactoring (migration `…006`, 26 Nov 2026)

The owner asked for four schema changes after reviewing the 39-table schema. The full write-up, with before/after tables and the column mapping, is [`docs/database-refactoring-report.md`](database-refactoring-report.md). The Prototype v1 and Prototype 2 docs are unchanged; where their schema sections differ, this section and the migrations are what the code follows.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| `blocks` is a toggle row: `is_active` and `updated_at`; unblock sets `is_active = false`, a reblock reactivates the same row | The owner's spec, and the same pattern as likes and follows (§2.6) | `created_at` is the first block ever; `/me/blocks` lists active blocks by `updated_at` (when the current block began). Neither column is indexed, so a toggle is a HOT update. The only readers are `notBlocked()` and the notification check, both now filter `is_active` |
| `papers` split into `paper_metadata` (ids, TLDR, OpenAlex topics), `paper_metrics` (counts, rank) and `paper_sync` (queue), each with `paper_id` as PK and FK, cascade | One writer and schedule per table: staff edit `papers`, the worker writes the other three. Columns, types, checks and uniques moved unchanged | **The API creates the three rows with every paper** (`createPaperCompanions`, in the same transaction, also used by the seed). Reads use inner joins, so a paper inserted without them would disappear from lists and the queue: any new insert path must call it. No trigger, to match the rest of the codebase (search refresh is also explicit) |
| `papers_trend_idx` becomes `paper_metrics_trend_idx ((coalesce(trend_rank, 2147483647)), paper_id)` without `WHERE status = 'published'` | A partial index can't reference another table's column | `rankPapers` already clears ranks of unpublished papers; the list query joins `papers` for status and keysets on `pm.paper_id`, so the index is read in order (checked with `EXPLAIN`) |
| `papers_sync_idx` becomes `paper_sync_due_idx (synced_at NULLS FIRST, paper_id)`; the "has a DOI or arXiv id" predicate moved into the query | The identifiers now live in `paper_metadata` | Papers with no identifier also sit at the head of the index (never synced), and each round skips them through a primary-key lookup. Fine for a curated collection of thousands; if it grows to many id-less papers, give them a non-NULL `synced_at` or a partial index on a flag |
| The summary columns moved into the **English** `paper_cards` row; new card columns `extra_questions text[]`, `data_source`, `evaluation`, `figures jsonb` | The owner's spec: cards are the single source of truth. These four had no card equivalent; `research_questions[1]` stays the headline `question`, the rest become `extra_questions` | Mapping: main_idea → key_idea, results → findings, method_steps and limitations by name. Bangla cards untouched |
| Conflict rule in the migration: a card someone edited (`updated_by` set, or `source = 'ai'`) wins over the summary; a card nobody edited (005's copy) loses to the summary, which kept being edited through `PATCH /admin/papers` after 005; empty fields are always filled | "Manually edited cards take precedence", without discarding newer summary edits | The losing text of every real conflict is written to `audit_log` (`action = 'paper.summary_migration'`, `actor_id` NULL, `changes = {kept, replaced}`), so nothing is lost. Review those rows after migrating a real database |
| The API keeps its Prototype 2 summary keys (`research_questions`, `main_idea`, `data_source`, `method_steps`, `results`, `figures`, `limitations`, `evaluation`) in `GET /papers/:id` and the admin paper endpoints | The owner asked to preserve contracts | They read and write the English card (`summaryFromEnglishCard`, `splitPaperBody` in the admin routes). A PATCH writes only the fields sent. Cards and their responses gain the four new fields |
| `refresh_paper_search()` reads question, extra questions and key idea of both cards; title and authors from `papers` | `main_idea` is gone; Bangla gets the same fields as English | The migration rebuilds every document. Callers are unchanged: every paper or card change and every sync call it |
| Report targets are validated per type before filing (no FK on purpose) | The owner's spec | User: active, not yourself (`400 SELF_REPORT`). Post and trail: visible to the reporter. Comment: live, in a thread the reporter can see, author not blocked either way. Otherwise `404`. A blocked user can still be reported |
| Verified on a throwaway cluster | The dev database still rejects the `.env` password | Up, down, up on a database with pre-`…006` data; a migration test (`test/migration.test.ts`) does the same on its own database; all tests pass; `src/db/types.ts` is real `kysely-codegen` output. **Run `db:migrate` on the dev database once its password is fixed**, then check `audit_log` for `paper.summary_migration` rows |

### 2.10 Backend support for the mobile app (migration `…007`, 26 Nov 2026)

Built with the mobile frontend; the app side is in [`frontend-implementation-notes.md`](frontend-implementation-notes.md).

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Learn areas:** `topics.field_id` and `courses.field_id` (nullable FK to `fields`, `ON DELETE SET NULL`, partial indexes) | The owner's brief organises Learn by five areas (ML fundamentals, Deep learning, Computer vision, Transformers, LLMs). Research already had them as `fields`, so one taxonomy now drives every tab's chips. Topics stay fine-grained concepts filed under an area | Learn items, questions, quizzes and tagged posts reach their area through their topic (`inArea` in `learn.service.ts`). New `?field=` filters on `/topics`, `/learn-items`, `/courses`, `/quizzes`, `/practice/questions`; `field` in topic and course responses; staff set it with `field` on `/admin/topics` and `/admin/courses` (audited). Deleting an area unfiles, never deletes |
| **Topic references carry their area:** `topic` on posts and learn items is `{ slug, name, field }`, where `field` is the area slug or null | The app colours a post or lesson by its area (the energy pass in the frontend notes) without fetching the topic | Additive; older clients ignore it |
| **`GET /v1/explore?field=`**: published posts from public accounts, not the viewer's own, newest first | Explore needed a discovery grid; `/feed` is follows only | Same visibility rule as search (`isSearchablePost`), so private-account posts never appear, even to followers. Ranking by engagement waits for Redis and watch data, like Reels (§3.1) |
| **`GET /v1/learn-items/:id` adds `completed_by_me`** (boolean): the viewer marked the item done, or reached it as a course step (26 Nov 2026) | The lesson screen opened as "Mark as done" even for finished lessons, because nothing told it otherwise | One `EXISTS` on `learn_item_completions` (primary key `user_id, learn_item_id`). Only the single item carries it: lists are the same for every viewer. Covered in `test/research.test.ts` (before and after Mark as done, per viewer) and `test/content.test.ts` (course progress) |
| **CORS allows PUT, PATCH and DELETE** | `@fastify/cors` allows only GET, HEAD and POST by default, so every browser client (the admin dashboard, the app's web build) failed on saves, toggles and edits | Covered by `test/cors.test.ts`. Native apps don't do CORS and were never affected |
| **Seed:** the five areas, 14 topics under them, 14 lessons (2 of them free outside videos), 3 of our courses and 6 free outside ones (Coursera, fast.ai, Karpathy, CS231n, Hugging Face, YouTube), 12 questions, 2 quizzes, 8 papers with English cards (3 with Bangla cards too), Learn first links, lineage edges, a roadmap per area; outside production, dev activity (profiles, follows, 12 posts, likes, comments, a paper discussion, 3 trails, saves, reading passes, notifications) | Every screen of the app needs real data to be built and checked | Papers carry no citation or upvote numbers: the worker's sync fills them from OpenAlex, Semantic Scholar and Hugging Face. Reseed a dev database with `db:reset`, `db:migrate`, `db:seed`. Field slugs changed (`ml-fundamentals`, `llms`, …) |
| Tests | | `test/learn-areas.test.ts` (filters, staff moves, explore visibility), a `…007` round trip in `test/migration.test.ts` (the `…006` test now migrates exactly one step), `test/cors.test.ts`. Run tests with `TEST_DATABASE_URL=postgresql://dev@localhost:55433/doshomik_test` (vitest doesn't read `.env`) and from PowerShell: Git Bash's lowercase drive letter makes vitest find no test files |

### 2.11 XP, levels and aliases (migration `…008`, 29 Nov 2026)

Asked for by the owner: XP for learning, course progress, finished courses (ours and outside ones), practice, quizzes and marks; levels at XP milestones, each with a name, the alias a user gets on reaching it. More XP sources and more ways to get an alias will follow, so the schema keeps *what pays* (`xp_rules`), *what was paid* (`xp_events`) and *the aliases* (`titles`, `user_titles`) apart. `docs/project-context.md` §1.6 listed gamification as out of v1; it now notes the owner's request. Backend only; the app doesn't show any of it yet.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **A ledger plus a stored total.** `xp_events` gets one row per award; `user_xp.total_xp` is updated in the **same transaction**, by one function (`awardXp` in `modules/xp/xp.service.ts`), called by the action itself | XP shows in the action's own response, and a total read on every profile is one row, not a sum. Nothing else writes either table, so they can't drift: no hourly repair, unlike the worker-moved counters (§2.6) | `recountXp` resets totals from the ledger, for the backfill or a migration that changes thresholds |
| **Each award pays once ever**, by the ledger's `UNIQUE (user_id, rule_id, dedupe_key)`. Keys come from `xpFor`: `learn_item:<id>`, `course:<id>`, `question:<id>`, `question_attempt:<id>`, `quiz:<id>` | Farm-proof without checking each source table: undoing and redoing a lesson, re-sending course progress, re-taking a quiz or answering a question right again pays nothing more. `awardXp` can be called on every request | Undo keeps the XP (games don't take it back). A paused rule records nothing, so the action pays once the rule is back on |
| **Amounts live in `xp_rules`**, keyed by a stable `code` (mirrored by `XP_RULE_CODES`), tuned by staff (`PATCH /admin/xp/rules/:code`, audited) | Balancing without a release. Each ledger row keeps what it paid, so retuning never changes anyone's total | A new XP source = a rule row (migration), an `xpFor` entry and one `awardXp` call |
| **Starting rules:** lesson or note 10; halfway through one of our courses 20 (2 steps or more); finishing it 50; a free outside course 40 (1 since `…009`, §2.12); any practice answer 2, capped at 40 XP a day; first right answer to a question 5; finishing a quiz run with every question answered 15; all right 25; `staff.grant` variable | Learning pays most; courses pay for depth; quizzes pay for marks through the per-question first right answer plus a perfect bonus. Practice answers pay a little every time so practising is rewarded, and the daily cap (in `APP_TIMEZONE`, as streaks are) stops grinding | A partial award fills the rest of a cap. Lessons reached as course steps pay as lessons (course progress marks them done) |
| **Levels are derived, not stored:** the highest `levels` row with `min_xp <= total`. 13 levels at `25·n·(n+1)` XP (0, 50, 150 … 3900) | Thresholds never go stale in user rows. The seeded content is worth about level 5, and later levels take sustained use | Thresholds change only by migration (it re-levels everyone and runs `recountXp`); staff can rename aliases but not move levels. More levels are a migration |
| **Aliases are their own catalog, `titles`**; a level points at its alias; `user_titles` records each alias a user holds with `source` (`level`, `staff`) and `unlocked_at` | Reaching a level is one way to get an alias; staff grants are another; achievements can be a third (`source = 'achievement'`) without touching levels | Aliases are never removed when XP drops. Staff revoke only what staff granted (`400 LEVEL_TITLE` otherwise) |
| **Level 0's alias (Newcomer) is everyone's**, with no `user_titles` row; `/me/titles` adds it | No signup, seed or backfill path has to create a row per user | `user_xp` is created with the first award; no row means 0 XP, level 0 |
| **The alias shown** is `user_xp.title_id`, any alias the user holds; NULL means their current level's (`PUT /me/title`) | The alias follows the user up the ladder unless they pick one | Shown on `/me`, sign-in responses and profiles (`xp: { total, level, title }`), private accounts included, like the counts. Not yet beside names in feeds and comments: `xpSummary` in `userSummary` would add a lookup per row, so it waits for the frontend to ask |
| **Alias names are journey or character words, never real roles or credentials** (the owner rejected "Researcher") | Real researchers and experts use the app; an alias like "Researcher" or "Expert" beside a name would read as a real title | Also out: Analyst, Scholar, Expert, Mentor, Practitioner. The rule is in the migration header, the admin title route and a test |
| **Quiz runs (`quiz_attempts`)**, scored on the server: `POST /quizzes/:id/attempts`, answers through the existing `POST /practice/questions/:id/answer` with `quiz_attempt`, `POST /quiz-attempts/:id/finish` | Quizzes had no attempts or scores (the phone computed the score), so "giving a quiz" and its marks couldn't pay. Reusing the answer endpoint keeps one grading path and one practice history | One answer per question per run (`question_attempts_quiz_once` → `409 ALREADY_ANSWERED`). Finishing counts the quiz's published questions then; unanswered = wrong; finishing again returns the same result. Runs left open 7 days are deleted by the hourly clean-up; their answers stay. `GET /quizzes/:id` adds `my_best` |
| **Free outside courses can be marked finished**: `PUT /courses/:id/complete` writes `course_progress` (`last_position` 0, `completed_at`) and pays once | Nothing recorded taking an external course. It is self-reported, but bounded: each course pays once and the catalog is ours | Our own courses → `400 NOT_EXTERNAL` (finish their steps). `DELETE` undoes it and keeps the XP. The course then shows in `/me/courses` |
| **Learn and Practice writes now run in a transaction** (completion, course progress, answers) | The award must commit with the action or not at all | Course progress pays for every reached step it sends; the ledger skips those already paid |
| **Level-ups notify through the outbox:** `awardXp` emits `xp.level_up` (the highest new level only) and staff grants emit `title.granted`; the worker writes one `title_unlocked` notification, where the user is their own actor, plus a push | Same delivery path as every other notification. Passing two levels at once shouldn't send two alerts | `notifications.title_id` and the new type are the one changed constraint. Push text is English (no user locale yet, §2.5) |
| **Staff tools** (admin role, audited): tune rules, create and rename aliases, grant or revoke an alias, add or deduct XP with a note (`±10000`, never below 0: `400 XP_BELOW_ZERO`) | Corrections, events and early-member aliases without SQL | `staff.grant` rows show in the user's history with the note |
| **Backfill**: `pnpm db:xp-backfill` (and the seed) pays past lessons, course progress, first right answers and quiz runs with the same keys, at the time of the activity, and notifies nobody | The dev database and any early tester data already had activity | Not backfilled: the daily-capped `practice.answered`. Safe to rerun |
| **Tests** | | `test/xp.test.ts` (11 tests: each source, caps, quiz runs, level-ups and their notification, aliases, staff tools and audit, backfill), a `…008` round trip in `test/migration.test.ts`. The test setup copies the seeded rows of `titles`, `levels` and `xp_rules` to a `test_fixtures` schema and restores them before each test, since every test empties all tables |
| **Deferred** | | XP from Research (reading passes), trails and practice streaks; achievements; leaderboards (an index on `user_xp.total_xp` then); the alias in `userSummary`; admin editing of level thresholds; Bangla push text |

### 2.12 Outside courses pay 1 XP (migration `…009`, 30 Nov 2026)

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **`external_course.completed` pays 1 XP** (was 40). It is set by a data-only migration, which changes the row only if staff haven't retuned it | "I finished this course" is self-reported. The owner noted that people could claim it just for the XP, so for now it pays a token amount | Awards already paid keep their 40 (the ledger is history). The app reads amounts from `/xp/rules`, so it shows "+1" with no release. Later: a way to verify completion (a certificate link, a quiz on the course, or staff review), then raise the amount again with a migration or `PATCH /admin/xp/rules/external_course.completed`. Tests: `test/xp.test.ts` (outside course pays 1 once), `test/migration.test.ts` (`…009` round trip; the `…008` test now steps down past `…009`) |

### 2.13 HTML lessons and demo Learn content (migration `…010`, 30 Nov 2026)

The owner wanted Learn to feel complete for demos. Courses were all short text, and "this is not how a course is taught". The answer has three parts: generated lesson videos in every course, lessons to try, and designed diagrams and flows to study.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Two new learn item kinds, `interactive` and `diagram`.** Each is one self-contained HTML page (inline CSS, SVG and script, no network) in the new `learn_items.html` column, up to 200,000 characters | One format covers "something to try" (sliders, taps) and "a designed static flow". HTML keeps text sharp at any size, follows the app's light or dark theme and is readable by screen readers, which an image is not. Storing the page in the row means nothing else to host, it works offline once loaded, and staff content stays in one table | `learn_items_html_check`: `html` is set exactly for the two kinds. Lists never select `html`; only `GET /learn-items/:id` and the admin item return it. The page contract (theme attribute, natural height, 16 px padding, no title, 44 px targets) is in `apps/api/demo/artifacts/README.md`. "Learn first" links count both kinds as notes |
| **The app shows the page full width and as tall as its content:** `HtmlLesson` is a WebView on Android and iOS and an `<iframe srcdoc sandbox="allow-scripts">` on web. The app sets `data-theme` on `<html>` and adds a script that reports the page height | The lesson scrolls as one; a page never needs its own scroll area. The sandbox has no same origin, no navigation and no pop-ups; on native, any http(s) navigation opens in the browser instead | `react-native-webview` is a new native module: **the EAS development client needs a rebuild** (Expo Go and the web build already have it). The instruction (the item's `body`) sits above the page |
| **Lesson videos use their own shape**, capped at 70% of the screen height, with the poster and a play button until the first play | The demo videos are portrait 4:5 so they fill a phone; a fixed 16:9 box letterboxed them | Works for any `media.width`/`height`; an unknown size falls back to 16:9 |
| **Demo content is generated, kept in the repo and seeded outside production:** <br>• 12 narrated, captioned videos (portrait 864×1080, H.264 + AAC MP4); <br>• 5 interactive lessons and 7 diagrams. <br>`pnpm --filter @doshomik/api demo:generate` renders the videos: SVG frames drawn by `sharp`, piped to `ffmpeg`, with Windows text-to-speech narration (silent with captions when that's missing). `db:seed` and `db:seed-demo` add them (`src/scripts/demo-content.ts`, data in `demo-data.ts`) | Real-looking content without hand-recording, in the app's palette. Captions are burned in, so the lessons work muted. Kept in the repo, so seeding needs neither ffmpeg nor speech | The videos are **ready progressive MP4s** in learn storage, not the HLS the upload pipeline makes, so they also play in the web build. URLs come from storage keys when read, so they follow `PUBLIC_URL`. Seeding is idempotent: lessons match on title and kind, courses on title. A changed video or page is refreshed on the next run, and a course whose steps differ gets the listed steps |
| **Every area has a course mixing a video, something to try or study, and the short notes.** Three starter courses are upgraded, and "ML fundamentals in four lessons" becomes "ML fundamentals: how models learn". Two new courses: "Neural networks, visually" (Deep learning) and "How language models read text" (LLMs) | The owner: courses should be short, and video is necessary. Separate demo courses would have duplicated the starter ones | Course steps were replaced, so a dev user's `last_position` in an upgraded course may now point at a different step. That's acceptable for dev data, and production is never seeded with the demo |
| **Tests** | | `test/html-lessons.test.ts`: both kinds need their page, it isn't allowed on other kinds, lists leave it out, detail returns it, completing pays XP, and a diagram becomes a note only by dropping its page. `test/migration.test.ts`: `…010` round trip, and the down migration removes HTML items. Demo seeding was checked by running it twice on the dev database; the second run adds nothing |
| **Deferred** | | Uploading and editing an HTML lesson in an admin UI (the API already takes `html`); an HLS option for the demo videos; Bangla narration and captions; a review step for staff-written pages (they run sandboxed, but their content isn't checked) |

### 2.14 Lecture video archive (30 Nov 2026, not in the app yet)

The owner asked for 30 video lectures of one minute or less, with a realistic, emotional voice, kept in `videoes-archive/` and not wired into the app yet. All 30 are for Reels and the feed (tagged with their topic); 10 of them are also course lessons. Everything is in [`docs/video-production.md`](video-production.md), including how to add them to the app. (The generator's own README, `videoes-archive/_generator/README.md`, exists only on the machine that renders: `videoes-archive/` is git-ignored.)

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Every lecture is mastered as a 1080×1920 reel; the 10 course lessons also get a 1080×1350 (4:5) cut** | Reels play full screen with `cover` and the lesson player is 4:5 with `contain` (`ReelPager.tsx`, `LessonVideo.tsx`); one shape cropped to the other would lose the title or the captions | Reel layouts keep everything out of the reel viewer's bottom third (caption and scrim) and right rail. Reel covers keep the title in the centre 4:5, because the feed crops covers there (`PostCard.tsx`) |
| **The ten course lessons form a new beginner course, "AI from zero: ten ideas to start with", and each also fits its area's existing course** | A reel viewer who wants more needs one obvious place to start; the existing area courses gain a lesson each | The course still needs a diagram or interactive and a note per lesson (courses are never video-only). Six new topics are needed first (list in the archive README) |
| **Voice: Kokoro v1.0 (Apache-2.0), run locally**, two narrators alternating by area, with a mood per scene (pace, pitch lift, level, pause), a small room, room tone and −16 LUFS loudness | The most natural open voice that can be shipped commercially, with no key, no cost and nothing sent outside; the moods give the "emotion by situation" the owner asked for | English only: Kokoro has no Bangla voice. Bangla versions are follow-up work. Regenerating needs the model files in `~/.cache/kokoro` |
| **Built by code in `videoes-archive/_generator/`** (scripts, per-area drawings, renderer), same approach as `apps/api/demo` but standalone (own `package.json`, fonts drawn as paths) | Re-renders are repeatable; one changed line re-narrates only that scene | Not part of the pnpm workspace; nothing in the app imports it |
| **Only styled videos remain; the library is the master copy (1 Dec 2026)**:<br>• Rendering stopped at 21 of the 30 restyled lectures (1–21). The app-look originals were deleted.<br>• `videoes-archive/` now holds only the generator (`_generator/`, README inside).<br>• All videos live in `apps/api/demo/library/`. | The owner: keep the styled reels in the codebase, delete the old ones, and keep no videos in the archive | <br>• `db:seed-demo` removes retired lectures' reel posts (and their files), archives their lessons, and leaves their video steps out of courses (AI from zero now has 8 videos).<br>• `publish` merges new renders into the library and refuses to run with nothing rendered.<br>• Render folders in the archive are git-ignored.<br>• Lectures 22–30 need re-narration, then a render: their drawings exist. |
| **The first 30 lectures are restyled (1 Dec 2026)**:<br>• Same words and narration, redrawn in the styled engine, each in an art style of its own (`videoes-archive/styled-lectures/`, `--set restyled`).<br>• `publish` swaps them in slug by slug, so re-seeding refreshes the same reel posts and course lessons in place. | The owner asked for the first 30 to look like the styled reels instead of the app UI | <br>• The narration is reused unchanged, one voice per area, so a course still has one teacher. Different voices per lecture would mean re-narrating 180 clips.<br>• The app-look originals stay in `videoes-archive/reels/` as an archive. |
| **All archive videos are in the app's demo content (1 Dec 2026)**:<br>• `build.mts publish` copies the finished media (never the generator) into `apps/api/demo/library/`.<br>• `db:seed-demo` posts every reel (30 lectures and 25 styled) from a channel account, `doshomikbytes`, tagged with its topic.<br>• `admin`, `learner1` and `learner2` follow that account.<br>• The seed adds *AI from zero: ten ideas to start with* and puts the ten lecture lessons into the area courses too. | The owner asked for them in the feed, Reels and courses. Reels list every published reel, but Home only shows followed accounts and never your own posts, so the reels need their own account that the dev users follow | <br>• The reels are progressive MP4s in post storage (`posts/<id>/`, signed URLs), not the HLS the upload pipeline makes.<br>• Posts are matched on re-runs by `media_assets.provider_asset_id = 'demo-reel:<slug>'`.<br>• The library is large, a few hundred MB. Consider Git LFS or keeping it out of git before committing.<br>• Production gets these through the real upload flow, not the seed. |
| **15 more styled reels (11–25) and the course "The classic ML toolbox" in the app (1 Dec 2026)**. Reels 11–15 (logistic regression, SVMs, random forests, naive Bayes, PCA) are its lessons, alternating with a short note each, an interactive (`interactive-logistic-regression`) and a diagram (`diagram-random-forest-vote`) | The owner asked for 15 more reels, 5 of them for a new course shown in the Learn tab now. One narrator for the five lessons, so the course has one teacher | The course goes in through the demo seed (`db:seed-demo`). The seed now also adds missing topics (`demoTopics`) and notes (`demoNotes`), because the starter seed only fills an empty database. Lesson videos are 4:5 crops of the reels, in `apps/api/demo/library/styled/course/` (see the next row). Dev and demo only, like all demo content. A real admin upload flow for courses is still the production path |
| **A second set: 10 styled reels (`videoes-archive/styled-reels/`)**, each in its own art style (pencil, neon, HUD, 3D clay, minimal, maximal, chalk, pixel art, 3D low-poly, blueprint) with its own narrator, full-bleed, with camera moves, dissolves and creator-style captions | The owner's review: the first 30 use the app's palette, header band and caption box, so they "feel like part of the app UI", "narrating another app's screen recording". Real course reels look like content, not chrome | Reels and feed only. The first 30 keep the app look. Re-skinning them in the styled engine is possible without new narration (follow-up, owner's call) |

### 2.15 Practice tab modes (4 Dec 2026, no migration)

Built for the Practice tab redesign from the owner's UX review; the mobile app is built against this contract. Practice now offers ways in beyond "Random" and "by topic": the questions you got wrong, the topics you studied lately, a course's questions, and a fixed list to retry. Code: `modules/practice/practice.service.ts` and `practice.routes.ts`; values the app also uses (`PRACTICE_MODES`, `ANSWER_FORMATS`, `PRACTICE_RESULTS`, `PRACTICE_RECENT_DAYS`, `PRACTICE_RECENT_TOPICS`, `PRACTICE_IDS_MAX`) are in `@doshomik/shared`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **The modes are filters on `GET /practice/questions`** (`mode`, `course`, `ids`), combined with `topic` and `field` by AND, not new endpoints | One question shape, one grading path (`POST /practice/questions/:id/answer`) and one history. "My mistakes in Transformers" is just `mode=mistakes&field=transformers` | Order: `ids` keeps the given order (it wins over a mode's order); `mode=mistakes` puts the latest wrong answer first; otherwise random, as before |
| **A mistake is a question whose latest answer by the viewer is wrong** (`DISTINCT ON (question_id)` over the viewer's answers, newest first) | Putting a question right takes it off the list; getting it wrong again brings it back. Answers given in quiz runs count, since they are practice history too | Archived or draft questions drop out (published only). Reads one user's answers through the existing `(user_id, created_at)` index. No spaced repetition yet (see Deferred) |
| **Recently studied topics**: up to 5, most recent first, studied in the last 14 days, with at least one published question. Studied = a lesson in `learn_item_completions` (at `completed_at`), or a lesson reached in a course (at `course_progress.updated_at`, a later step counting as more recent than an earlier one) | Course progress only stores how far you got and when you last moved, so every reached step shares that time; the step order breaks the tie. Course progress also writes completions, but only the first time, so without the course side revisiting a course would not count | Steps are numbered 1..n over the course's **published** lessons, as `last_position` counts them (§2.5), not by raw `course_items.position` (1-based, with gaps for drafts). A completion or course step counts even if the lesson or course was archived since: the topic was still studied, and only the topic (public) is shown. `field` narrows the topics **before** the 5 are picked, so an area's chip shows that area's recent topics |
| **`GET /me/practice/modes?field=`** returns the recent topics and both counts. It and `mode=recent` / `mode=mistakes` run the same two functions, `recentTopics` and `questionPool` | The tab shows "12 questions from your recent topics" before the user taps; the number must be what the session then serves | `question_count` for recent is the published questions in those topics, for mistakes the same set as `mode=mistakes`. Tests compare each count with the matching list, with and without `field` |
| **`course`**: questions on the topics of a published course's published lessons. An unknown or unpublished course gives an empty list, not `404`; a malformed id is `400` | It is a filter, and filters that match nothing return nothing, like an unknown `topic` or `field` | An outside course (no steps) gives an empty list too |
| **`ids`**: comma-separated, 1 to 20 different UUIDs. A malformed id, none, or more than 20 different ids is `400`. A repeated id is dropped, keeping its first place, and an empty item (a trailing comma) is ignored. Unknown or unpublished ids are left out. `limit` doesn't apply | "Retry these" after a session, or from history, where the same question can appear twice. Dropping repeats is kinder than refusing a list the app built from history | Up to 20, in the given order (`array_position`). The other filters still apply. The raw value is capped at 2,000 characters |
| **`answer_format` on every question**: null for multiple choice; for a short answer, `number` when the stored answer is a plain number after trimming (`^-?[0-9]+([.,][0-9]+)?$`), else `text` | The app can open a number keyboard without being sent the answer | Computed in SQL from the stored answer; the answer never leaves. Quiz questions (`GET /quizzes/:id`) carry it too, since they share the shape (additive). The minus sign is allowed, so the app needs a keyboard with one (the iOS decimal pad has none) |
| **A plain-number short answer matches with either decimal separator** (`3,5` = `3.5`); everything else is graded as before (case and extra spaces ignored) | A number keyboard types the device's decimal separator, which may not be the one staff stored | Still a text comparison, so it adds no false matches: `1` never matches `1,000`, and `0.50` doesn't match `0.5`. Multiple choice compares the option text only. Tested in `test/practice-modes.test.ts` |
| **`GET /practice/topics?field=`**: every topic with published questions, by name, with `question_count` and the viewer's `attempts` and `correct` on that topic's questions | A "pick a concept" list with progress, in one call | `{ items }` without pagination (a small fixed list, like `/topics`). `attempts` include answers to questions archived since, matching the per-topic numbers in `/me/practice/stats` |
| **`GET /me/practice/stats` adds `week: { attempts, correct }`**, a rolling 7 days (`now() - interval '7 days'`) | "This week" on the stats card | Not the calendar week and not `APP_TIMEZONE` days, unlike `streak_days` |
| **`GET /me/practice/history?result=right\|wrong`**, and each answer adds the question's `correct_answer` and `explanation` | The review screen shows what was right without a second call; the user has already answered, so nothing is given away | Still cursor-paginated, newest first. Includes answers to questions archived since, as before, with their current answer and explanation: the prompt was already shown, and the user saw both when answering. If staff ever park sensitive rewrites in a draft, null these two for unpublished questions |
| **`GET /quizzes` adds `my_best`** (`{ correct, total }` or null) per quiz, by the same rule as the single quiz (most right, then earliest finished), from one shared query (`bestRun`) | The quiz list shows your score without opening each quiz | One small subquery per listed quiz through `quiz_attempts_user_idx`. `GET /quizzes/:id` is unchanged (its `my_best` also has `finished_at`) |
| **No migration** | Every new query reads one user's rows through an existing index: `question_attempts (user_id, created_at)`, the `(user_id, …)` primary keys of `learn_item_completions` and `course_progress`, `quiz_attempts_user_idx` | If heavy users make `mode=mistakes` slow, add `question_attempts (user_id, question_id, created_at DESC)` |
| **Tests** | | `test/practice-modes.test.ts` (11 tests): mistakes (wrong then right drops out, wrong again returns, newest first, archived and other users' answers), recent through a lesson and through course progress, step order, the 14-day window (backdated rows), the cap of 5, `ids` order, repeats and validation, `course` (draft lessons, unknown and draft courses), `answer_format` for number, text and multiple choice, decimal-separator grading, modes counts against the lists with and without `field`, `week`, `/practice/topics` counts, history `result` and new fields, quiz list `my_best` |
| **Deferred** | | Value-aware grading for `number` answers (`.5` or `0.50` for `0.5`, maybe a tolerance): extend `isRightAnswer` in `practice.service.ts` and test it; decide first how to read `1,000` (thousands or decimal). Spaced repetition for mistakes (a question answered right once leaves the list at once). Counting reels watched or papers read as "studied" (no watch data yet, §3.1) |

### 2.16 Search for the Explore redesign (5 Dec 2026, no migration)

Built for the Explore redesign (`docs/frontend-implementation-notes.md` §14). Code: `modules/search/search.service.ts` and `db/search.ts`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Topic and course results carry their learn area** (`field: { slug, name, name_bn } \| null`, the same `fieldRef` as `/topics` and `/courses`), and suggestions for topics, papers and courses carry the area's slug (`field`); people have none | The app marks each result and suggestion with its area's glyph in the area's colour, so a mixed list can be scanned by area | Additive. One left join per searcher, and one indexed subquery per suggestion |
| **A half-typed last word is a prefix.** Full-text conditions use `websearch_to_tsquery(q) OR to_tsquery(the same words, the last as a prefix)`, so "atten" finds "Attention Is All You Need". `prefixQueryText` builds the prefix text from letters, marks and digits only, so no tsquery operator typed by the user gets through | Suggestions match titles by `ILIKE`, so they offered things the full search for the same text didn't find. The app's "Search for “…”" row made that gap obvious | Applies to posts, lessons, courses and papers (search and `/papers?q=`), in English and Bangla for papers. The prefix side is left out for a quoted phrase, an `or`, a `-word` exclusion (so an exclusion is never undone), or a last word under 3 characters. Only the query changed, so the GIN indexes still serve it (`@@` with `:*` prefixes). Tested in `test/content.test.ts` (the helper, a paper, a post, an exclusion) |

### 2.17 Course exams, pass marks and timed runs (migration `…011`, 5 Dec 2026)

Asked for by the owner on 5 Dec 2026, with the Learn and Practice restructure in `docs/frontend-implementation-notes.md` §15: every course has an exam, taken from the course page or from Practice, and Practice offers concept-wise exams. Code: `modules/practice/practice.service.ts` (the quiz section), `practice.routes.ts`, `modules/learn/learn.routes.ts` (the course's `exam`), `modules/admin/practice.routes.ts`, `scripts/practice-seed.ts` and `scripts/demo-questions.ts`. Shared values: `QUIZ_KINDS`, `QUIZ_PASS_PERCENT_DEFAULT`, `QUIZ_TIME_LIMIT_MIN_SECONDS`, `QUIZ_TIME_LIMIT_MAX_SECONDS`, `QUIZ_TIME_GRACE_SECONDS`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **A course exam is a quiz with `course_id`**, and a concept exam is the quiz that already existed (one topic). No `kind` column: `kind` in responses is derived (`course` when `course_id` is set) | One table, one run flow (start, answer, finish), one history and one grading path. Staff build an exam the way they build a quiz: pick questions in order | A second `kind` column could disagree with `course_id`. If a third kind comes (a mock exam over a whole area), add the column then, with a check tying it to the targets |
| **One live exam per course** (`quizzes_one_exam_per_course`, a unique index on `course_id` where the status isn't archived). An exam never has a topic (`400 EXAM_WITH_TOPIC`, checked against the stored quiz on edit too), and an outside course can't have one (`400 EXTERNAL_COURSE`) | The course page shows "the" exam. Archiving keeps the old exam's runs as history | A second live exam, from create, edit or restoring an archived one, is `409 COURSE_HAS_EXAM` (mapped in `lib/error-handler.ts`, so every path says the same). Deleting a course deletes its exam and the exam's runs, as deleting a quiz always did; courses are archived, not deleted, in practice |
| **An exam is visible only while its course is published** (`selectQuizzes` joins the course) | An exam for a hidden course would lead to a course page that 404s | Applies to the list, the single quiz and starting a run. Runs already finished stay in `/me/quiz-attempts` |
| **Every quiz has a pass mark** (`pass_percent`, 1 to 100, default 70), concept quizzes too. A run passes when `correct × 100 ≥ pass_percent × question_count` | The owner called the concept quizzes practice exams; pass or fail gives both kinds the same meaning | `passed` is judged at finish and stored on the run, like the counts, so a later change to the mark never rewrites history. Finished runs before 011 were judged against 70%, which every quiz had |
| **Time limits are optional** (`time_limit_seconds`, 60 s to 3 h; null = untimed). The run's deadline is fixed when it starts (`quiz_attempts.deadline_at`) | Exams can be timed without timing every practice quiz. Fixing the deadline at the start means staff changing the limit never shortens a run already under way | An answer after `deadline_at` plus 15 s (`QUIZ_TIME_GRACE_SECONDS`, for network and clock slack) is `409 QUIZ_TIME_UP`, compared with the database clock. Finishing is always allowed after the deadline, and unanswered questions count as wrong. The app counts the limit down from when the run started on the device (so a wrong phone clock doesn't matter) and finishes for the user at zero |
| **`course_exam.passed` pays 40 XP once per exam** (a new rule; the code is in `XP_RULE_CODES`). `quiz.completed` and `quiz.perfect` still apply to exams | Passing an exam is the finish line of a course; it should pay like finishing one (50) without doubling it | Keyed `quiz:<id>`, so a replaced exam can pay again. The backfill (`pnpm db:xp-backfill`) pays it for passed exam runs. The down migration takes it back out of the ledger and the totals |
| **The best run is a passed one first**, then the most right answers, then the earliest; `my_best` gains `passed` and `finished_at` on the list too | A pass is what the exam row shows ("Passed · 9/10") | Additive: older clients read `correct` and `total` as before |
| **`GET /courses/:id` carries `exam`**, the same shape as a list item, composed in the route from `getCourseExam` | The course page shows the exam as the course's last stop without a second call | `learn.service` doesn't import the practice service (that would be a cycle: practice already imports learn) |
| **`GET /quizzes` takes `kind` and `course`**; `field` matches a concept quiz through its topic's area and an exam through its course's area (`coalesce(c.field_id, t.field_id)`) | Practice lists course exams and concept exams in separate sections, both under the area filter | Order stays newest first, cursor-paginated |
| **Seeded exams.** `practice-seed.ts` builds each course's exam from the published questions on its lessons' concepts, one concept at a time in course order (up to 10, a minute per question, 70%), and gives every concept with 3 or more questions an untimed "<concept> check". `seed.ts` runs the course exams on the starter content (production too). The demo seed adds a 51-question bank (`demo-questions.ts`) first | Exams need enough questions to mean something; the starter set had one or two per concept | Safe to rerun, in production too: only a course or concept that has never had an exam (an archived one counts) gets one, so staff edits and removals stick. A course whose lessons change later keeps its exam's questions; staff update them through the admin API. Questions are matched by prompt, topics by name |
| **An exam with no published questions is left out** of `GET /quizzes` and the course's `exam` | Every question a draft would be a dead end: the run refuses to start (`400 EMPTY_QUIZ`) | A direct link (`GET /quizzes/:id`) still finds it with `question_count: 0`, and the app's exam page says it has no questions yet |
| **Exams aren't proctored.** An answer inside a run comes back checked, with the right answer and the explanation, like any practice answer. The question bank is shared with practice | Practise, then test: exams are built from the same questions practice serves, so the answers are learnable by design. The app keeps right and wrong out of sight until the results (no feedback, no haptics) | Someone reading the API responses could pass an exam; the stake is 40 XP once per exam. If an exam ever certifies anything: hold the verdict inside a run (answer returns only that it was saved, finish returns the review) and draw exam questions from a pool practice doesn't serve |
| **Tests** | | `test/exams.test.ts` (4 tests): staff rules (one per course, no topic, no outside course, ranges, archive and restore), listing by kind, area and course, the exam on its course, `completed_by_me`, hiding with a draft course, pass and fail at the mark, XP once for the pass, the best run, the fixed deadline, `QUIZ_TIME_UP` and finishing late, and an exam whose questions are all drafts staying out of lists and off its course. `test/migration.test.ts` gains migration 011 (backfill, constraints, down with XP taken back) |
| **Deferred** | | Resuming an unfinished run (leaving still forfeits it, as before). Shuffling the question order per run (the app already shuffles each question's options per session, frontend §15). A cooldown between exam attempts. Certificates for a passed exam. The admin dashboard's screens for exams (the API is ready). **A run doesn't keep the pass mark it was judged against:** if staff change an exam's mark, old runs keep their stored verdict while the app draws the new mark on the bar. To finish: add `quiz_attempts.pass_percent` (backfilled from the quiz), set it at finish, and return it with `my_best` and the attempts |

### 2.18 Worked-example boards and chapter courses (migration `…012`, 5 Dec 2026)

Asked for by the owner on 5 Dec 2026: the text steps in courses are "so unreadable, so user unfriendly"; study should be quick, effective and visual, with a hook. Keep the videos and the interactive pages; where a step has no video or interactive, explain it in a structured, mathematical way (highlighted text, equations, step-by-step working, figures) on a canvas that stands out from the app's colours. After seeing the first draft they added: a white block on the cream page "is just getting blended"; it needs a solid black or other strong edge, and the white should look like real paper. The app side is in `docs/frontend-implementation-notes.md` §16. Code: `migrations/…012_learn-board-kind.sql`, `demo/boards/` (kit, build, sources), `src/scripts/demo-data.ts` and `demo-content.ts`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **No course has a plain-text step.** Every text note in a course became a worked-example board, and every course was rebuilt around them | The owner's direction above. A paragraph is the one format that is neither quick nor visual | `text` stays a valid kind (staff can still write a note on a concept), but the demo courses use none. The memory rule "courses are never text-only" now reads "never a text step" |
| **A new HTML kind, `board`** (migration `…012`: the three `learn_items` checks gain it). A board is one self-contained page like `interactive` and `diagram`: a question, the rule as an annotated equation, real numbers worked one tap at a time, a figure, the idea in one line, and a one-tap check | Reusing `diagram` would label a worked example "Diagram" in every list. Its own kind gives it its own name and glyph ("Worked example") and lets the lesson screen show the sheet alone. The web view, sandbox and page contract are the ones `…010` built, so nothing new runs in the app | Admin create and edit accept it through `LEARN_ITEM_KINDS` / `HTML_LEARN_ITEM_KINDS`; the html must come in the same change as the kind. Rolling back turns boards into diagrams with their page, so course steps, completions and links survive |
| **Notes become boards in place.** Each board in `demo-data.ts` names the note it `replaces`; the seed finds that row (title, kind `text`) and changes its kind, title, body and page in one update | Same row id, so course steps, "Learn first" links on papers, completions and XP already paid keep pointing at it. The exams session's course exams go by the lessons' topics, which don't change | 17 notes (12 starter, 5 demo) became 17 boards; an 18th, `board-loss`, is new. Re-running the seed finds the board by its new title and changes nothing |
| **Production starter content still has text notes.** `seed.ts` on an empty database creates the 12 starter notes; the boards come only with the demo content, which production never runs | Board pages live in `apps/api/demo/`, which isn't part of a production deploy | Before launch, publish the boards through the admin API (`PATCH /v1/admin/learn-items/:id` with `kind: 'board'` and the built page from `demo/artifacts/board-*.html`), or move the built boards beside the starter seed and let `seed.ts` read them. Listed in §4 |
| **One kit for every board** (`demo/boards/kit.css`, `kit.js`), built into each page by `build.mts` (`pnpm demo:boards`), which also enforces the 60 KB limit. Authoring guide: `demo/boards/README.md` | 18 hand-styled pages would drift apart. The page contract wants one self-contained file, so the kit is copied in at build time rather than linked | `demo/artifacts/board-*.html` are build output: edit `src/` and rebuild |
| **Paper with a solid edge** for every white block: white with a fine grain and faint graph rules on boards, a 2 px ink edge (cream on the slate sheet of the dark theme), radius 6. The 14 existing pages get the same edge and grain from `demo/boards/paper.mts` (`pnpm demo:paper`), which writes a marked block into each page's style | The owner's second note above. The grain is an inline SVG noise filter, so the pages still load nothing | A new hand-written page adds its white blocks to the list in `paper.mts` |
| **Courses are chapters.** A course is written as runs of steps on one concept: watch the video, work it through on the board, then try the interactive or see the diagram. The app heads a chapter wherever the concept changes (frontend §16), so the shape needs no new column | Seven courses were rebuilt: *ML fundamentals: how models learn* (5 chapters, 14 steps), *Neural networks, visually* (5, 12), *How vision models see* (3, 9), *Foundations for reading Transformer papers* (4, 11), *The classic ML toolbox* (5, 12), *How language models read text* (3, 7), *AI from zero: ten ideas to start with* (10, 23). The two retired lecture videos are gone from the step lists instead of being skipped with a warning | Named chapters that don't follow concepts would need `course_items.chapter`; not needed yet. Dev users' saved positions in a rebuilt course may now point at a different step, as in §2.13 |
| **Money in a board is in taka, written "Tk"** (Tk&nbsp;5&nbsp;lakh) | The learners are in Bangladesh, and the ৳ sign isn't in the boards' serif or sans fonts, so it fell back to a mismatched glyph | Write amounts as `Tk&nbsp;<n>` so the number never wraps away from its unit |
| **Checked on the dev database** | `pnpm db:migrate` applied `…012` and `pnpm db:seed-demo` converted the notes | The 7 courses have 88 steps and none is text (38 videos, 27 boards, 13 diagrams, 10 interactives); 17 of the 18 boards are former notes; 15 completions carried over; no text items are left. `demo/shoot.mjs` now kills Chrome's whole process tree before removing its profile: on Windows the old version left about 35 MB behind on every run |
| **Tests** | | `test/html-lessons.test.ts`: a board needs its page, and a note becomes a board in place keeping its id and the learner's completion. `test/migration.test.ts`: `…012` round trip (boards refused before it; kind and page change together; rollback keeps them as diagrams) |
| **Deferred** | | The admin dashboard's editor for boards (the API is ready). Boards in Bangla: like every HTML lesson they are English for now; a Bangla board would be a second item. Bangla text in a board's maths needs a check on Android fonts first |

### 2.19 Video design doc (5 Dec 2026, no code)

The owner noted that the video rules had never been written down as a design doc.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **[`docs/video-production.md`](video-production.md) is the video design doc**: history, non-negotiables, format and safe zones, drawing and writing rules, voice engine and moods, mastering, pipeline, QA checklist and a register of all 55 reels | The rules lived in a git-ignored README, §2.14 and Claude's memory. The generator itself is git-ignored, so the repo had no record of how videos are made | §2.14 now links to it. Check the register before choosing a new art style |
| **Voicebox was trialled and dropped (5 Dec 2026)** | The owner tried it for narration on five extra reels and decided not to use it | Uninstalled; the trial reels, scripts and the 18 GB engine were deleted. Kokoro remains the narration engine |

### 2.20 The Paper Card in 11 parts, normalized (migration `…013`, 12 Dec 2026)

The owner redesigned the paper page's Summary as 11 parts (their 10, plus Figures) and asked for an efficient, normalized schema that is easier to secure later. The app side is in `docs/frontend-implementation-notes.md` §20.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Card text in rows, not columns**: `paper_cards` keeps only the header; `paper_card_entries` holds one row per paragraph or list item, keyed (paper, lang, section, position); `summary_sections` is the lookup of the 11 sections | Three new sections would have meant three more columns on an already 12-column row. A new section is now one lookup row. Every read is a primary-key prefix scan | `PAPER_SUMMARY_SECTIONS` in `packages/shared` must match the lookup; a test checks it. Item limits per section are in the shared list and enforced by `PUT /admin/papers/:id/cards/:lang` |
| **`evaluation` stays its own section** | The Prototype 2 field maps 1:1, so old admin clients keep working | The app shows it inside part 08 under "How it was measured" |
| **`takeaway` and `glossary` retired, archived not dropped** | The owner removed them from the page | Their text is in `audit_log` (`paper.card_migration`); the down migration restores it |
| **Figures belong to the paper**: `paper_figures` + `paper_figure_texts` (per language) + `paper_figure_sections` (which parts it illustrates) | The old jsonb repeated each image per card language and held bare URLs | Figures reach the app under `cards.<lang>.figures` with that language's text, English as fallback. The Prototype 2 `figures` key is still filled (English captions) |
| **Only figure uploads can be figures**, in the database: composite FK `(media_id, media_purpose)` → `media_assets (id, purpose)` with `media_purpose` pinned to `paper_figure`; `ON DELETE RESTRICT`; one figure per image | A private post photo (served only through signed URLs) must never become a public figure, even through a bug in the API | `cleanUp` in the worker skips images a figure uses. Deleting a figure through the API deletes its image too |
| **`reuse_basis` on every figure** (`open_licence`, `permission`, `demo_only`) | Turns "only when the paper's licence allows reuse" into data a reviewer can audit | The API never serves `demo_only` when `NODE_ENV=production` and the admin API refuses it there |
| **Admin `figures` input removed** from `POST/PATCH /admin/papers` | Figures now need an upload and a reuse basis; a URL list can't carry either | Figure routes: `/admin/papers/:id/figures` (list, add, edit, reorder, delete), all audited |
| **Demo figures cut from the real papers** (`pnpm demo:figures`, `demo/figures/figures.json`): 24 figures from the 8 seed papers, each with a plain explanation, loaded by `db:seed-demo` as `demo_only` | The dummy papers are real papers, so their figures can be real; the owner asked for that | Development only. pdfjs-dist (Apache-2.0) and @napi-rs/canvas (MIT) are devDependencies; AGPL MuPDF was avoided. PDFs are cached in the gitignored `demo/.work/pdf/` |

Deferred, with how to finish:

- **Least-privilege database role on the VPS**: the app role gets no write on `summary_sections` and no DDL; migrations run as a separate owner role. One `GRANT`/`REVOKE` script when the VPS is set up.
- **Card review for authenticity**: add `reviewed_by` / `reviewed_at` to `paper_cards` (one migration) and show only reviewed AI cards.
- **Row-level security** on the card tables, if moderation ever needs per-row rules; each table is small and keyed by paper.
- **Real figures in production**: upload with purpose `paper_figure` and `reuse_basis` `open_licence` (e.g. CC BY papers) or `permission`. The demo set must be replaced, not promoted.

### 2.21 Chapter quizzes (migration `…014`, 12 Dec 2026)

Asked for by the owner on 12 Dec 2026: every course had one exam after it finished; it also needs a small quiz at the end of each chapter, and the big exam after the whole course. The app side is in `docs/frontend-implementation-notes.md` §21. Code: `migrations/…014_chapter-quizzes.sql`, `modules/learn/chapters.ts` (the chapter rule), `modules/learn/learn.routes.ts` (the course's `chapters`), `modules/practice/practice.service.ts` (`listChapterQuizzes`, the pass award), `modules/admin/practice.routes.ts` (`kind` and its checks), `scripts/practice-seed.ts` (`ensureChapterQuizzes`). Shared values: `QUIZ_KINDS` gains `chapter`; `XP_RULE_CODES` gains `chapter_quiz.passed`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **A chapter is still read from the steps, not stored**: a run of consecutive steps on one concept (§2.18). A chapter quiz is named by its course and the chapter's concept (`course_id` + `topic_id`) | Every course is already written one concept per chapter, and the questions a chapter quiz draws on are filed by concept. A stored chapter would need a course editor change, a backfill and a way to keep it in step with the steps, for no gain today | The rule lives in one place, `chapters.ts`, used by `GET /courses/:id` and the seed; the app no longer derives chapters itself. A step with no concept joins the chapter before it (leading ones join the first). A concept that comes back later in a course starts a new chapter; its one quiz goes after the later chapter. Named chapters that don't follow concepts would need a `course_chapters` table; quizzes would then point at it instead of a topic |
| **`quizzes.kind` is stored now** (`concept`, `chapter`, `course`), with checks tying it to the targets: a concept quiz has no course; a chapter quiz and an exam have one; an exam has no topic | §2.17 deferred the column "until a third kind comes". Without it, deleting a topic (`topic_id` is `SET NULL`) would silently turn a chapter quiz into a second exam for its course | A chapter quiz whose topic is deleted stays a chapter quiz with no chapter: its runs stay as history and the course page no longer shows it. `kind` is fixed once created (`400 QUIZ_KIND_FIXED`); archive and recreate to change it. The API keeps calling the exam `course`, so older clients read it as before |
| **One live quiz per chapter** (`quizzes_one_quiz_per_chapter`, unique on `(course_id, topic_id)` for live chapter quizzes); `quizzes_one_exam_per_course` now counts exams only (same name, same `409 COURSE_HAS_EXAM`) | The course page shows "the" quiz after each chapter, as it shows "the" exam | A second one, from create, edit or restore, is `409 CHAPTER_HAS_QUIZ` (`lib/error-handler.ts`). The same index serves the course page's lookup |
| **Admin `kind` is explicit for chapter quizzes.** `POST /admin/quizzes` with `kind: 'chapter'` needs `course` and `topic` (`400 CHAPTER_TARGETS`), and the topic must be one a lesson of the course teaches, drafts included (`400 TOPIC_NOT_IN_COURSE`). Without `kind`, the old rule holds: a course makes an exam, and a topic with it is `400 EXAM_WITH_TOPIC` | A course and a topic together used to be refused; quietly giving it a new meaning would surprise any client built on §2.17 | On edit the targets are checked only when the topic or course changes, so a title or pass-mark edit still works after the course's lessons move on, or on a chapter quiz whose topic was deleted. A course whose lessons later drop a concept keeps that concept's quiz, unplaced; staff archive it. `GET /admin/quizzes` takes `?kind=&course=` for a course's quizzes |
| **`GET /courses/:id` returns `chapters`**: `{ n, topic, first_step, last_step, quiz }` for every chapter, `quiz` shaped as in `/quizzes` or null | The course page places each quiz after its chapter with no second call, as it does the exam | A chapter quiz shows only while its course is published and while it has a published question, like the exam. `exam` now matches `kind = 'course'` only; before, any quiz with the course would have matched |
| **`GET /quizzes?kind=chapter`** lists chapter quizzes; `course=` gives a course's exam and its chapter quizzes. The app's Practice lists ask for `kind=course` and `kind=concept`, so chapter quizzes stay on their course | A chapter quiz checks one step of a course; Practice's exam sections are for whole courses and whole concepts | Practise a chapter again through its concept's practice or its quiz on the course page |
| **`chapter_quiz.passed` pays 10 XP once per quiz**; `quiz.completed` (15) and `quiz.perfect` (25) apply as to every quiz | Passing should mean more than finishing, as it does for the exam (40), but a chapter is a small step: five chapters' passes (50) equal finishing the course | Keyed `quiz:<id>`. The backfill (`pnpm db:xp-backfill`) pays it for passed chapter quiz runs and now finds exams by `kind`. The down migration takes it back out of the ledger and the totals and deletes chapter quizzes (their runs go with them) |
| **Seeded chapter quizzes** (`ensureChapterQuizzes`): every published course of ours with two chapters or more gets a quiz after each chapter whose concept has 2 or more published questions: up to 5 of them, untimed, passing at **60%**. `seed.ts` runs it on the starter content (production too); the demo seed runs it after the exams | Chapters have 3 or 4 questions in the bank; at 70% a 3-question quiz would need every answer right, while 60% passes 2 of 3, 3 of 4 and 3 of 5. A one-chapter course already has its exam | Safe to rerun: a chapter whose course has ever had a quiz on that concept, an archived one included, is skipped, so staff edits stick. On the dev database it added 35 quizzes, one per chapter of the 7 demo courses. The chapter quizzes and the exam draw on the same questions (the bank is shared by design, §2.17) |
| **Not gated.** A chapter quiz doesn't lock the next chapter, as the exam doesn't lock finishing | The owner asked for a quiz after each chapter, not a gate; a learner who knows the material shouldn't be stopped | The app leads into each untaken quiz (§21 of the frontend notes). A gate would be: refuse `PUT /courses/:id/progress` past a chapter's last step until its quiz has a passed run |
| **Checked** | | `pnpm db:migrate` applied `…014`, round-tripped down and up; types regenerated; `pnpm db:seed-demo` added 35 chapter quizzes. The live `GET /v1/courses/:id` of *ML fundamentals* returns its 5 chapters, each with its quiz, and the exam; the app showed them on the course rail (web, 390 px) |
| **Tests** | | `test/chapter-quizzes.test.ts` (4 tests): the chapter rule and quiz placement, staff rules (targets, taught concept, one per chapter, kind fixed, editing a quiz whose topic is gone, archive and restore, list by kind and course), the course's `chapters`, lists by kind, drafts hidden, and XP for the pass once and never as an exam pass. `test/migration.test.ts` gains `…014` (backfilled kinds, checks, both indexes, a deleted topic, XP taken back on the way down) |
| **Deferred** | | The admin dashboard's screens for chapter quizzes (the API is ready). Named chapters that don't follow concepts (a `course_chapters` table, above). Gating the next chapter on a pass (above). Drawing a course exam's questions away from its chapter quizzes' once the bank is big enough: order the exam's picks by whether a chapter quiz uses them |

### 2.5 API shape

| Decision | Why |
| --- | --- |
| Everything under `/v1` | The doc: old app versions stay installed for months |
| `id` in every response is the public UUID. Topics and fields are named by `slug` (`/v1/topics/attention-mechanism`) | The doc's public ids and slugs |
| Visibility rules live in `src/db/visibility.ts` and every query uses them | The doc: one shared query layer for private accounts, blocks, drafts and deleted items |
| Another user's private upload, notification or session returns 404, not 403 | Doesn't confirm it exists |
| Course steps are renumbered 1..n over the **published** items | Drafts in a course don't leave gaps |
| `GET /v1/papers/:id/related` ranks by shared Learn first topics, then same field | A useful "Papers like this one" without Elasticsearch; replaced by semantic similarity later |
| Request validation only (zod); responses are not schema-checked | Selects name their columns explicitly, so no hidden fields leak. Response schemas come with the OpenAPI spec (§4) |
| Text in push messages and emails is English | User language isn't stored yet (§4) |

## 3. Deferred work: install later

### 3.1 Redis

**Why it is deferred:** it isn't installed, and nothing in this round strictly needs it.

**What waits on it:**

- rate-limit counters shared across processes (they are in memory now);
- the per-account sign-in delays (`LoginThrottle`, in memory now);
- the doc's caches: the first feed page (60 s), hot profiles, paper and course pages, topic lists;
- the ranked reels list;
- optionally, the per-request session lookup cache.

**Steps:**

1. Install Memurai Developer (Windows) or Redis in WSL2 locally; on the VPS, use the Redis container from `stack-v1.txt`.
2. Add `REDIS_URL` to `src/config/env.ts` and `pnpm add ioredis`.
3. In `src/app.ts`, pass `redis: new Redis(env.REDIS_URL)` to `@fastify/rate-limit`. Routes keep using `lib/rate-limits.ts` unchanged.
4. Re-implement `LoginThrottle` with `INCR` and `PEXPIRE` on keys `login:<name>`, keeping the same class API.
5. Cache the first feed page per user for 60 s (key `feed:<userId>`). Delete the key in the `follow.created` and post-publish handlers.
6. Reels ranking: a maintenance job scores recent reels (recency, `like_count`, and watch completion once it exists) into a sorted set `reels:ranked`; `listReels` reads ids from it, falling back to newest-first.

### 3.2 Several workers (leases)

**Why it is deferred:** one worker is enough at this scale, and the advisory lock in `src/worker.ts` keeps it safe.

**Steps:**

1. Add a migration with `locked_until timestamptz` on `outbox_events` and `media_assets`.
2. Claim rows with `UPDATE … SET locked_until = now() + interval '5 minutes' WHERE id = (SELECT id … WHERE processed_at IS NULL AND (locked_until IS NULL OR locked_until < now()) ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`.
3. Remove the advisory lock.

### 3.3 Object storage, CDN and a video provider

**Why it is deferred:** they need accounts and keys. Local disk stands in behind `Storage`.

**Steps for S3/R2 + CDN (self-hosted encoding):**

1. Write `S3Storage implements Storage` in `src/lib/storage.ts`:
   - `createUploadUrl`: a presigned PUT with content-type and content-length conditions, or a presigned multipart upload for resumable uploads;
   - `rawSize`: `HeadObject`;
   - `openRaw`: download to a temp file, deleted in `release()`;
   - `putProcessed`: upload the folder;
   - `publicUrl` and `signedUrl`: CDN URLs. For HLS, use CloudFront signed cookies or a signed path prefix, like the local `/media/s/<token>/` scheme.
2. Choose the implementation from env (`STORAGE_DRIVER=s3`). Stop registering `storageRoutes` when it isn't local.
3. Data moves by copying `media/processed/` to the bucket; keys are unchanged.

**Steps for a managed video service (Mux, Cloudflare Stream, Bunny):**

1. Set `media_assets.provider` and `provider_asset_id`.
2. Replace `processVideo` with "create the asset at the provider", and take readiness from its webhook.
3. Write the `media.ready` outbox event exactly as the worker does now; everything downstream stays the same.

### 3.4 Elasticsearch (or OpenSearch)

**Why it is deferred:** it isn't installed, and semantic search needs an embedding model (Elastic's `semantic_text` needs ML features, a trial or paid licence, or an external embedding API). Search runs on Postgres meanwhile, as the doc's fallback.

**Steps:**

1. Run Elasticsearch 8 locally (Windows zip, no Docker) or on Elastic Cloud. Add `ELASTICSEARCH_URL` to env and `pnpm add @elastic/elasticsearch`.
2. Create one index per type (users, posts, topics, learn, courses, papers), each behind an alias. Add search-as-you-type fields for names and titles, and a synonym list for topics ("LLM" → "large language model").
3. Indexer: add a handler for `search.sync` in `src/worker/outbox.ts`. Load the entity, then index it or delete it when it's no longer visible (deleted, draft, private, inactive). Start with a full rebuild script that indexes everything and swaps the alias.
4. Semantic part: give `learn`, `courses` and `papers` a `semantic_text` field built from title, summary, main idea and research questions, and merge keyword and semantic hits with RRF.
5. Search service: query Elasticsearch, filter by the viewer's blocks (pass their blocked ids), and fall back to the current Postgres searchers on error, as the doc requires.
6. `GET /v1/papers/:id/related`: switch to a semantic kNN query; keep the topic-overlap version as the fallback.
7. Nightly job: compare per-type counts between Postgres and the index, and reindex any drift.

### 3.5 Push notifications (Firebase Cloud Messaging)

**Why it is deferred:** it needs a Firebase project and a service-account key. Push tokens are already stored per session (`PUT /v1/sessions/current/push-token`), and messages already go through `providers.push`.

**Steps:**

1. `pnpm add firebase-admin`. Add `FCM_SERVICE_ACCOUNT_JSON` to the secrets.
2. Write `FcmPush implements PushSender` in `src/providers/index.ts` using `sendEachForMulticast`.
3. Clear `sessions.push_token` for tokens FCM reports as unregistered.

### 3.6 Google sign-in keys

The code is done. Create OAuth client ids (Android with the app's SHA-1, iOS later, web for the admin panel) in Google Cloud, and put them in `GOOGLE_CLIENT_IDS`.

## 4. Deferred work: product and hardening

| Item | Why deferred | How to finish |
| --- | --- | --- |
| Web page for deletion requests (Google Play requires a link) | It is a web UI; the API already supports it: sign in, then `DELETE /v1/me` | A small page in the admin web app (or a static page) that signs in and calls `DELETE /v1/me` |
| Restore an account during the grace period | Not asked for; needs UX | Allow login for `status = 'deleted'` within the grace period with a `restore: true` flag that clears `deleted_at` |
| Sign in with Apple (iOS) | iOS comes later | `auth_identities.provider` already allows `apple`; add an `AppleIdTokens` verifier (JWKS at `appleid.apple.com/auth/keys`) and `POST /v1/auth/apple` |
| 2FA recovery codes and replay guard | Keeps this round small | Store hashed recovery codes; remember the last used TOTP step per user to reject reuse |
| Play Integrity / App Attest | Needs a Google Cloud project; doc phase 8 | Verify the integrity token on sign-up and posting; reject or rate-limit failures |
| OpenAPI spec for the iOS team | Doc: "Describe the API in an OpenAPI spec" | Add `@fastify/swagger` with `jsonSchemaTransform` (the zod schemas already describe every request), plus response schemas |
| Monitoring: metrics, tracing, crash reporting, alerts | Infra, not local | OpenTelemetry for Fastify and pg; alert on 5xx rate, p95 latency, outbox backlog (`processed_at IS NULL`) and dead events (`attempts >= 10`) |
| PgBouncer, separate DB users, backups with point-in-time recovery, secrets manager | Deployment work (doc phase 1 / production) | App DB user with DML only and a migration user with DDL (`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES …`); run migrations with the migration user; secrets in the VPS secret store, not `.env` |
| Worked-example boards in production (§2.18) | Board pages are built into `apps/api/demo/`, which production doesn't deploy, so a fresh production database still gets the 12 starter text notes | Publish each built `demo/artifacts/board-*.html` through `PATCH /v1/admin/learn-items/:id` (`kind: 'board'`, `html`, new `title` and `body` from `demo-data.ts`), or move the built boards next to the starter seed and have `seed.ts` create boards instead of notes |
| Watch-time and view analytics | Doc: send to an analytics store, not Postgres | Batch playback events from the app to an analytics service; feed reels ranking (§3.1) |
| Notification and email text in Bangla | User language isn't stored | Add `users.locale`; pick templates by it, or send data-only pushes and let the app render the text |
| Read replica, partitioning `notifications` and `question_attempts` | Only at millions of rows | As in the doc's efficiency table |
| Feed precomputed timelines | Only once the feed's p95 latency passes about 100 ms | As in the doc |
| Automated nudity and violence screening | Doc: "Later" | A worker step before `media.ready` |
| Change username | Not in the doc | `PATCH /v1/me { username }` with the same lowercase and unique rules |
| Paper discovery queue | Group A curates by hand (`/admin/papers/import`) | A `paper_candidates` table filled from Hugging Face daily papers above an upvote threshold, reviewed in the admin panel |
| Comment upvotes on papers (A9 → A15) | Belongs to Paper Clubs | `comment_votes (user_id, comment_id)` plus a stored `comments.upvote_count` moved by outbox events, and `?sort=top` |
| A real Bangla text search dictionary | PostgreSQL has none built in | Replace the `bangla` configuration's mapping with a Hunspell or custom dictionary; queries stay the same |
| Group B (cards and prerequisites suggested by AI) and Group C (maps, roadmaps, comparisons, claim checks) | Not specified yet | They write `paper_cards` (`source = 'ai'`), `paper_prerequisites` (`suggested_by = 'ai'`) and `research_outputs` |

## 5. Known limitations to keep in mind

- **One API process and one worker process.** Rate limits and sign-in delays are in memory, so they aren't shared across API processes. The advisory lock refuses a second worker.
- **Counts lag by about a second** (outbox). The app should update like and comment counts optimistically.
- **Prototype 1 uploads.** Post media is kept as `legacy` assets with their old URLs, but the Prototype 1 `/media/posts/...` and `/media/avatars/...` routes no longer exist. Prototype 1 never shipped, so only local test files are affected.
- **`apps/api/.env` was regenerated** for the new variables (`APP_SECRET`, `PUBLIC_URL`). Set `SEED_ADMIN_PASSWORD` again if you had changed it.
- **Unverified email doesn't block anything yet.** `email_verified` is exposed so the app can prompt for it. Gating posting on verification is one `where` clause if wanted.

## 6. Breaking changes from Prototype 1

There are no clients yet, so the API changed in place:

- All routes moved under `/v1`.
- Ids are UUIDs; topics and fields use slugs.
- Sign-in returns `access_token` and `refresh_token`, and needs `platform`.
- Posts take a `media_id` from the upload flow instead of a multipart file.
- `/admin/media` is replaced by `POST /v1/media/uploads` with purpose `learn` or `paper_figure`.
- Admin content is created as a draft and must be published.

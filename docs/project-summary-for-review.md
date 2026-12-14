# Doshomik Bytes: project summary (for an outside review of the Research section)

Written 9 Dec 2026 from the repository (`doshomik-bytes`), its design docs and the running local build.

## 1. What the product is

Doshomik Bytes (দশমিক বাইটস) is a bilingual **Bangla/English social learning app for machine learning, AI and research**. It takes the short-form social-feed habit (Instagram/TikTok-style scrolling) and fills it with educational content: short reels on ML concepts, image and text posts, short lessons, team-made courses, practice questions, and structured guides to research papers.

- **Audience:** students and early-career engineers in Bangladesh and West Bengal who want to get into ML/AI. For them, English technical prose is a second barrier on top of a hard subject. They typically use mid-range Android phones, slow or intermittent 3G/4G and limited data, and Bangla is their first language.
- **Platform:** Android first (Google Play), iOS later from the same codebase.
- **Business model:** everything is free. There is no monetisation yet.
- **Content split:** the team (admins) creates courses, lessons, questions, papers and roadmaps. Users create posts and reading "trails".
- **Design principle:** borrow the interaction patterns of mainstream social apps (bottom tabs, vertical reel viewer, double-tap to like, bottom sheets), but use our own brand. The look is light-first: white, teal-blue and amber/yellow, with one vivid colour per learning area.

## 2. Tech stack and status

| Part | Stack | Status |
| --- | --- | --- |
| Mobile app | React Native, Expo SDK 58, Expo Router, TypeScript, TanStack Query | Built; runs as a dev build and on the web preview |
| API | Node.js, Fastify, zod, Kysely | Built, versioned under `/v1` |
| Database | PostgreSQL 18; 50 tables after 12 migrations | Built |
| Background worker | Separate Node process: media (FFmpeg → HLS, WebP images), outbox (counters, notifications, email), maintenance, **paper ingestion** | Built |
| Search | PostgreSQL full text plus `pg_trgm` | Built. Elasticsearch with semantic search was planned but is deferred |
| Admin dashboard (web) | React | **Not built yet.** The admin API exists, so content is currently managed through API calls and seed scripts |
| Deferred infrastructure | Redis, object storage and CDN, push notifications (FCM), several workers | Designed, not installed |

Development notes: authentication is fully built (email/password, Google, 2FA for staff, sessions, refresh-token rotation), but it is switched off during development so the app can be built faster.

## 3. App structure

Five bottom tabs: **Home · Learn · Explore · Research · Profile.**

- **Home:** a following feed of text, image and reel posts. The header has Create (+), Reels (a full-screen vertical video page) and Notifications.
- **Learn:** XP level in the header. There are two parts:
  - *Study:* our courses, free external courses, and concepts.
  - *Practice:* sets of 10 questions, named quizzes, a short quiz after each chapter of a course, course exams with pass marks and timers, a mistakes mode, and history with accuracy and streak.

  Learn items can be video, text, an image or diagram, an interactive HTML lesson, or a "worked-example board".
- **Explore:** one search box for people, papers, lessons, courses, topics and posts, plus a grid of community posts filtered by area.
- **Research:** see section 4. It is meant to be **the main attraction** of the app.
- **Profile:** posts, a Research tab with reading counts and published trails, and settings. Language (English/বাংলা) and theme are changed only in settings.

**Five learning areas** act as one shared filter across Research, Learn, Practice and Explore:
- ML fundamentals
- Deep learning
- Computer vision
- Transformers
- LLMs

**Gamification:** XP for lessons, courses, practice and quizzes, 13 named levels, and unlockable aliases. Aliases are deliberately never real titles like "Researcher", because real researchers use the app.

## 4. The Research section in detail

### 4.1 Purpose and rules

The goal is to get a learner **ready to read a real paper**, not to replace reading it. The rules the project has followed so far:

1. **Papers are their own database entity**, not a kind of post.
2. **We never host PDFs.** The paper page links out to the original (abstract page, PDF, code). Figures are added only when the paper's licence allows reuse.
3. **Summaries are structured, not narrative.** The team writes the paper in 11 parts (12 Dec 2026):
   1. Key Idea
   2. Problem Statement
   3. Research Gap
   4. Research Questions / Objectives
   5. Novelty & Contributions
   6. Methodology (numbered steps)
   7. Dataset & Data Sources
   8. Key Findings & Results (with how they were measured)
   9. Figures (cut from the paper, each with a plain explanation)
   10. Limitations
   11. Practical Applications

   Each part is rows in a normalized schema (`paper_card_entries`, `paper_figures`), not a column.
4. **Papers connect to learning through topics.** When a lesson is added for a topic, it automatically appears under every paper that lists that topic as a prerequisite.
5. **The collection is curated, not crawled.** Staff import papers by arXiv ID or DOI, and the worker fills in the metadata. Staff edits always win over automatic data.
6. **The app never calls scholarly APIs directly.** Only the background worker does.
7. **No AI-generated content yet.** Prototype v1 banned AI summaries and "chat with a paper". The database already has places for AI output (described below), but nothing writes to them.

### 4.2 What the user sees (built)

**Research tab:**
- **The "desk":** one contextual row that adapts to the user:
  - "Up next" (a saved, unread paper);
  - "This month: 2 explored · 1 studied";
  - "Pick the fields you care about";
  - "Start the <field> roadmap".
- **Reading paths:**
  - *Roadmaps:* staff-made, one per field, papers in reading order with a note on why each comes where it does.
  - *Trails:* made by users, at least 2 papers each, with the author's notes. Trails can be reported and moderated.
- **Paper list:** filter chips by area (plus "For you" from the user's interests), sorted by Trending or Newest, with search in the tab header.

**Paper screen:**
- A header with the title (serif), authors, venue/year and metrics (citations, a "New" tag, Trending), plus links to the abstract page, PDF and code.
- **"Before you read" readiness meter** (for example "2 of 5 ready"), which opens **Learn first**: each prerequisite concept with:
  - why it matters;
  - one link (a lesson, note, quiz or reel, with its length);
  - an "I already know this" button.
- Three tabs:
  - **Summary:** "the tree": the 11 parts hang on branches of a trunk that grows down the page with the scroll, each unfolding from its branch in 3D. Tapping a part opens that part in a window over 82% of the screen, laid out by its kind (headline block, points, numbered steps, numbered items, figures), with ✕ and Previous / Next by name; **View all** shows every part on one numbered page. An English / Bangla switch when both cards exist, and an "AI note" slot.
  - **Connections:** "Builds on" and "Built on by", each citation labelled by intent (supporting, background, contrasting), plus similar papers.
  - **Discussion:** threaded comments.
- **Bottom bar:** "Open paper" plus a 3-step reading tracker, **Explored → Studied → Reproduced**, with dates and a private 400-character note.
- **Menu:** Your reading · Add to a trail · Share · Copy link.

**Library:** saved papers, read papers and my trails, with this-month and all-time counts.

Research results also appear in Explore's global search, and share links open the paper in the app.

### 4.3 Data model (main research tables)

| Table | What it holds |
| --- | --- |
| `papers` | Metadata: title, authors, year, venue, arXiv ID, DOI, links, citation count, TLDR, trend rank, field, status (draft, published, archived). **One field per paper** |
| `paper_cards` | The structured summary, **one card per language** (`en`, `bn`), with `source` (staff, or AI later) |
| `paper_prerequisites` | Paper → topic, with label, "why", a typed link (lesson, quiz or reel) and `suggested_by` (staff, or AI later) |
| `paper_edges` | Citation lineage *between papers in our collection only*, with intent |
| `paper_saves`, `reading_passes` | Bookmarks; reading step 0–3 with per-step dates and a private note |
| `user_known_topics`, `learn_item_completions` | "I already know this", and finished lessons. Together they drive the readiness meter |
| `roadmaps` / `roadmap_steps` | One staff roadmap per field |
| `trails`, `trail_items` | User-made reading paths |
| `research_outputs` | Saved AI results (maps, roadmaps, comparisons). The table exists; nothing writes to it yet |
| `comments` | Shared by post comments and paper discussions |

### 4.4 Paper ingestion (background worker)

- Sources:
  - **OpenAlex:** metadata and references.
  - **Semantic Scholar:** citation counts, TLDR, open-access PDF, reference intents.
  - **Hugging Face daily papers:** trending signal.
- Up to 10 papers are synced a minute (new ones, queued ones, and any older than 7 days). Hugging Face is read every 6 hours.
- **Trend rank** puts Hugging Face trending papers from the last 14 days (by upvotes) first, then sorts by citations, then by newest. "New" means published within 30 days.
- Semantic Scholar only gives the intents background, methodology and result. Methodology is mapped to "supporting". **"Contrasting" can only be set by staff.**
- Bangla search runs without a stemmer: PostgreSQL has no Bangla dictionary, so it uses its `simple` configuration.

### 4.5 Current content

**Papers:** the app carries **21 papers** in its own code (the paper library, `@doshomik/shared/papers`), four per area and five in ML fundamentals, each with all 11 parts; the database holds the same papers under the same ids. The launch target is about 50.
- ML fundamentals: Random Forests, Adam, XGBoost, DQN
- Deep learning: LSTM, Dropout, Batch Normalization, GANs
- Computer vision: LeNet, AlexNet, ResNet, ViT
- Transformers: Bahdanau attention, Attention Is All You Need, T5, FlashAttention
- LLMs: Word2Vec, BERT, GPT-3, InstructGPT

**Around them:**
- 20 English summary cards, but only 3 Bangla ones;
- 47 prerequisite links;
- 29 lineage edges;
- 27 roadmap steps across 5 fields;
- 3 sample trails.

The Learn side has 38 topics, 59 learn items, 13 courses and 63 questions.

### 4.6 Known gaps and deferred research work

- **No admin dashboard.** Writing about 50 bilingual structured summaries, with prerequisites and figures, has no proper authoring tool yet.
- **Bangla coverage is thin.** Only 3 of 21 papers have a Bangla card.
- **Paper discovery queue:** auto-suggest new papers from Hugging Face into a review queue for staff. Designed, not built.
- **Paper Clubs and comment upvotes on discussions:** planned, not built.
- **Semantic search and "papers like this one" by meaning:** Elasticsearch was planned but deferred. Related papers currently rely on shared topics.
- **AI work is specified only in outline:**
  - *Group B:* AI-suggested summary cards and prerequisites, reviewed by staff before publishing.
  - *Group C:* concept maps, personal roadmaps, paper comparisons, claim checks.

  The tables are ready for both; the product rules are not decided.
- **One field per paper.** Interdisciplinary papers can't sit in two areas.
- **Citation lineage covers only papers in the collection.** Important citing papers outside it are not shown.
- **No analytics yet** on what people read, where they drop off, or whether "Learn first" actually helps.

## 5. Principles any new scope should respect

- Low-end Android performance, small downloads, offline-friendly caching and correct Bangla rendering are **requirements**.
- Bilingual is structural: every string is in both languages, and content is mixed Bangla/English.
- Familiar navigation only; no novel interaction patterns that users must learn.
- The team curates. Trust and accuracy matter because real researchers use the app.
- Changes are added as new tables and columns, without breaking existing ones.
- Authorisation and validation are always enforced on the server.

## 6. What we want advice on

1. **How to approach the Research section next.** What to strengthen first: content depth (more papers, Bangla cards), the learning bridge (Learn first, readiness), community (trails, discussion, Paper Clubs), or discovery (trending, semantic search, recommendations).
2. **New scopes worth adding.** For example:
   - AI-assisted summaries with a human review step;
   - Bangla explanations;
   - concept maps;
   - a "reproduce this paper" track with code notebooks;
   - reading groups or clubs;
   - research-skill lessons (how to read a paper, how to evaluate claims);
   - deadlines and calls for papers;
   - paths from reading to writing a first paper.
3. **Responsible AI use.** How to use AI responsibly given the "no AI-generated content" rule so far: where AI helps (drafting cards, suggesting prerequisites, translation, Q&A), how to label it, and how to keep accuracy.
4. **Measuring success.** How to tell that Research is working: reading completion, readiness-to-read, retention, community activity.
5. **Content operations.** How a small team can produce and maintain about 50 high-quality bilingual paper guides, and what tooling the admin dashboard needs first.

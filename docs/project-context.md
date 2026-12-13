# Doshomik Bytes — Project Context & UI/UX Specification

> Drop this file at the repo root (`PROJECT_CONTEXT.md`, or rename to `AGENTS.md` / `.cursorrules` / `CLAUDE.md` as your tool expects). It describes *what we are building* and *how it must look and feel*.
>
> **Source of truth:** `docs/Prototype v1 — Features, User Flows & Database Schema.md` is the absolute truth for scope, features, user flows and the database. This file has been aligned to it. If anything here ever disagrees with that document, that document wins. When an instruction in a task conflicts with either file, follow the files unless the task explicitly overrides them.

---

## 0. Condensed context (paste this when you only have room for one paragraph)

Doshomik Bytes (দশমিক বাইটস) is a bilingual Bangla/English mobile social-learning app for machine learning, AI and research: a short-form social feed whose content is educational rather than entertainment. Prototype v1 is Android-first, built with React Native + Expo + TypeScript, a Node.js API and one PostgreSQL database with 16 tables across four areas: Social, Learn, Practice and Research. Users post text, one image, or one reel (up to 90 seconds), follow people, like, comment and reply. They learn from short learn items and team-made courses, practise MCQ and short-answer questions by topic, and read structured summaries of research papers with a "Learn first" list, a saved/reading/completed tracker, a starting roadmap per field and a discussion thread. The app has five tabs (Home, Learn with Practice inside, Explore, Research, Profile); Create, Reels and Notifications sit in Home's header; the language is chosen in Settings. The UI follows mainstream social-app conventions users already know from Instagram-class apps: a fixed bottom tab bar, a full-screen vertical swipe reel viewer, bottom sheets for secondary actions, double-tap to like and pull-to-refresh, so navigation needs no learning. The visual identity is our own (our palette, our wordmark, our icon set): we borrow the *interaction patterns*, never the *branding*. Light-first in the owner's colour theme (dark available), Bangla-first typography, fast on cheap Android phones and slow networks.

---

## 1. Product overview

### 1.1 What it is

Doshomik Bytes is a **social learning platform for ML, AI and research**, in Bangla and English. Its purpose is to turn the short-form scrolling habit into actual learning. A user opens the app expecting the familiar loop of a social feed and gets educational content: a 45-second reel on attention, an image post on gradient descent, a short learn item explaining batch normalisation, a structured summary of a paper they had been too intimidated to open.

Content covers ML fundamentals, deep learning, neural networks, transformers, generative AI, LLMs, AI agents and current research.

### 1.2 Who it is for

Mainly Bangladeshi and West Bengali students and early-career engineers who want to get into ML/AI, and for whom English technical prose is a second barrier on top of a hard subject. Assume a mid-range Android phone, intermittent 3G/4G, a limited data budget, Bangla as first language and English as a working second language. The team (admins) creates the courses, learn items, questions, papers and roadmaps; users create posts.

This audience shapes every technical decision. Low-end Android performance, a small bundle, aggressive media optimisation, graceful offline states and Bangla text rendering are **product requirements, not polish.**

### 1.3 Platform and stack

The production stack is in `docs/stack-v1.txt`. Prototype v1 is built and tested **locally** first, using only what that needs (no Docker for now).

- **Mobile:** React Native + Expo + TypeScript. Android-first; the codebase stays cross-platform-clean so iOS is a scheduling decision, not a rewrite. Never add an Android-only native dependency without noting the iOS consequence.
- **API:** Node.js over HTTPS. It handles authentication, content, search and permissions.
- **Database:** one PostgreSQL database, 16 tables, exactly as defined in the Prototype v1 schema: real constraints, indexes and versioned migrations. Search uses Postgres itself (full-text indexes plus `pg_trgm`), not a separate search engine.
- **Media:** files live in object storage (S3, Cloudflare R2, the VPS disk or similar); the database stores only the URL. During local development, media is stored on disk and served by the API behind a storage interface.
- **Jobs:** Redis + a queue worker with FFmpeg for video processing (validation, transcoding, thumbnails), never in the request path.
- **Admin:** admins are ordinary users with `role = 'admin'`. A React admin dashboard is where they create courses, learn items, questions, papers and roadmaps.
- **Later (deployment):** Hostinger VPS, Caddy, Docker Compose, as described in `stack-v1.txt`.

### 1.4 Core feature set (Prototype v1)

| Area | What ships |
| --- | --- |
| **Account and profile** | Sign up and log in with email, username and password. Edit profile: display name, bio, avatar. Profile page shows posts and follower/following counts, plus the paper reading tracker. |
| **Social** | Create a post: text only, one image, or one reel (up to 90 seconds). Home feed: posts from people you follow, newest first. Reels page: reels only, in a scrolling viewer. Like and comment on posts, reply to comments. Follow and unfollow users. |
| **Learn** | Learn items: a single short video, figure/diagram, or text explanation, each tagged with one topic. Courses: an ordered set of learn items made by the team. External courses: a card linking to a free outside course (Udemy and similar). One learn item can stand alone and also sit inside one or more courses. |
| **Practice** | MCQ and short-answer questions, each tagged with a topic. Pick a topic or get random questions. Answer, then see the correct answer and the explanation. |
| **Research** | Paper list (about 50 at launch), filter by field, search. Paper page: original link, research questions, main idea, data source, step-by-step method, results, figures, limitations, evaluation. Learn first: the topics to know before reading, with our videos where we have them. Save a paper and track it as saved, reading or completed. Starting roadmap: pick a field and get papers in reading order. Discussion under each paper, with replies. |
| **Across the app** | Notifications for follows, likes, comments and replies. One search box covering users, posts, topics, learn items, courses and papers. |

Everything is free.

Rules that keep v1 small (from the Prototype v1 doc):

- One media file per post, no carousels. Reels are capped at 90 seconds.
- One `comments` table serves both post comments and paper discussions.
- One starting roadmap per research field.
- Paper list sections (research questions, method steps, figures) live inside the `papers` row.

### 1.5 Hard product constraints — do not violate these

1. **The Prototype v1 doc is the scope.** Build its features, flows and 16 tables, and nothing it lists under "Left out of v1". New capabilities arrive later as new tables or columns, without changing what v1 already has.
2. **Bilingual is structural, not an afterthought.** Every user-facing string goes through i18n from the first commit. No hardcoded English in JSX, ever. Bangla and English content coexist in the same feed, in the same list, sometimes in the same post.
3. **`papers` is a first-class database entity**, not a kind of post. Papers are tied to Learn and Practice through `topics` (`paper_prerequisites` → `topics` ← `learn_items`), so adding a video for a topic makes it appear in every paper that lists that topic.
4. **We never host research PDFs.** The paper page links out to the original (`paper_url`). Admins add figures only when the paper's licence allows reuse.
5. **Paper pages are structured summaries, not narrative ones.** They show the paper in 11 parts written by the team (key idea, problem statement, research gap, research questions / objectives, novelty & contributions, methodology, dataset & data sources, key findings & results, figures, limitations, practical applications; since 12 Dec 2026), plus Learn first. The point is to get the user ready to read the paper, not to replace reading it.
6. **Server-side rules match the database.** Reels over 90 seconds, self-follows, comments attached to nothing and other invalid rows are rejected by the API and by the schema's `CHECK`s.

### 1.6 Explicitly out of scope for v1

From the Prototype v1 doc's "Left out of v1": course progress; practice history and scores; named quizzes; several images per post (carousels); several roadmaps per field; a paper in several fields; a learn item covering several topics; saved posts (bookmarks), blocking, reporting, hashtags, messages and view counts; email verification, password reset and sessions.

Also not in v1: AI-generated content of any kind (summaries, chat with a paper, recommendations); a For You feed (Home is the following feed only); shares; video captions/subtitle tracks; links from posts to papers or lessons; paper difficulty, licence badges, lineage or peer reviews; livestreaming; creator monetisation; gamification; code execution sandboxes; moderation tools.

Do not build these, and do not leave half-built scaffolding for them. When v1 expands, course progress and practice history are the most likely first additions.

> **Since added at the owner's request:** gamification as XP, named levels and aliases (backend, 29 Nov 2026; migration `…008`, [implementation notes §2.11](prototype-2-implementation-notes.md#211-xp-levels-and-aliases-migration-008-29-nov-2026)). Aliases are never real roles or credentials ("Researcher", "Expert"…), because real researchers use the app. The app screens came on the same day (Learn header, Progress, level-up sheet, profile line): [frontend notes §8](frontend-implementation-notes.md#8-learn-and-xp-redesign-29-nov-2026).

---

## 2. UI/UX design direction

### 2.1 The governing principle

**Borrow the interaction grammar of mainstream social apps; never borrow their brand.**

Our users already know how an Instagram-class app works. They know the bottom tab bar is navigation, the heart is a like, a card with an avatar at the top-left is a post, a full-screen video that swipes vertically is a reel, three dots open options, and a swipe down dismisses a sheet. We adopt every one of those conventions as-is, because every convention we invent instead is a tax on a user who came here to learn ML, not to learn our app.

So layout, navigation, gestures, affordance placement and information density should feel immediately familiar to anyone who uses Instagram, TikTok or YouTube Shorts.

**What we never copy:** Instagram's wordmark, logo or camera glyph, their icon set, their magenta-orange-purple gradient, their exact colour values, their illustrations, or any of their proprietary assets. Our visual identity (palette, wordmark, iconography, illustration style) is our own and is defined below. If you find yourself reproducing a recognisable piece of someone else's branding, stop and use our tokens instead.

### 2.2 Information architecture

> Updated 26 Nov 2026 to the owner's frontend brief (it replaces the earlier five-tab layout), and on 5 Dec 2026: Research moved from a Home sub-tab into the tab bar, in Reels' place, and Reels became a page opened from Home's header. Decisions and the full Research design: [`frontend-implementation-notes.md`](frontend-implementation-notes.md) (§18 for the 5 Dec change).

**Five fixed bottom tabs. Home has its own header and holds the feed only:**

```
┌────────────────────────────────────────────────────────────┐
│  (+)                 Doshomik. (wordmark)       Reels  Bell │  ← Home header
├────────────────────────────────────────────────────────────┤
│                         CONTENT                            │
├────────────────────────────────────────────────────────────┤
│   Home      Learn      Explore     Research     Profile    │  ← tab bar
└────────────────────────────────────────────────────────────┘
```

- **Home** — the feed: posts (text, image, reel) from people you follow, newest first. Reels show a poster that opens the full-screen viewer. With few follows, "Suggested for you" and a way into Research.
- **Research** — the main attraction: your desk (one contextual row: Up next, this month, pick your fields, or start a roadmap), reading paths (Roadmaps, Trails), then papers by area; paper search in the tab's header. Pushes Paper, Learn first, Roadmaps, Trails, Trail, Library.
- **Learn** — the level and XP in the header (opens Progress), then `Study · Practice`. Study has its own tabs, `Courses · External free · Concepts`. The areas (ML fundamentals, Deep learning, Computer vision, Transformers, LLMs) are a **filter**, not tabs: a funnel button on each bar, with 'Showing <area> · Clear' under it while one is on. Courses: the next step (one ink block) and our courses; External free: free courses on other sites (1 XP for "I finished this", self-reported). Practice: accuracy and streak, a set of 10 questions (by area or Random), named quizzes (scored on the server), history. Redesigned 29 Nov 2026: [frontend notes §8](frontend-implementation-notes.md#8-learn-and-xp-redesign-29-nov-2026).
- **Explore** — one search box for people, papers, lessons, courses, topics and posts (results in Top · Papers · Learn · People · Posts); while not searching, a grid of posts filtered by area.
- **Profile** — avatar, name, bio, counts, Edit profile or Follow, then `Posts · Research` (reading counts and published trails). Settings from the gear: the app language (English/বাংলা, the only place to change it) and theme first.
- **Header: Create (+)** — a sheet: `Text · Image · Reel`, each a full-screen flow. **Reels** — the reels feed, a full-screen page of its own over the tabs (reel posts only, vertical paging, Back at the top left). **Bell** — notifications with an unread dot.

The tab bar has labels; the active tab gets a filled icon and a full-strength label. Tapping the active tab returns its stack to the top. It is hidden only under full-screen screens (create flows, trail editor, edit profile, the reels feed, the single-reel viewer, the image viewer, a practice session).

**Pushed screens**, shared by every tab's stack: Paper, Learn first, Roadmaps, Trails, Trail, Library, Paper search, Course (ours, or a free outside course), Lesson, Topic, Practice, Practice session, Practice history, Progress, XP history, Post, Comments, Profile, Notifications, Settings.

### 2.3 Visual language

**Light-first**, in the owner's direction of 5 Dec 2026: "white, a teal bluish colour and a yellow", made clear and apparent. Ink `#151820`, teal-blue `#0B7A8C`, bright teal `#2BB3C0`, deep teal `#0F4C5C`, amber `#EBA10A`, Practice yellow `#F3C55B`, snow `#F0F4F6`. A cool near-white page, pure white surfaces, ink text, teal-blue for actions and progress, amber for XP and reward, yellow for practice and exams. Nothing is beige: it replaced the 30 Nov cream palette (cream `#F1E0C5`, deep teal `#285763`, gold `#D2A452`), which the owner found dull. Depth is one language on every screen, never a shadow: white blocks stand on a cool-grey 3 dp ledge (`edge`), coloured blocks on a 4 dp ledge in a deeper shade of their own colour, filled buttons on a 3 dp ledge that presses in, and an area's colour washes across its sheets and detail-page heads (`ui/Raised.tsx`, `ui/Wash.tsx`; frontend notes §19). Dark is a full first-class theme on the ink, with snow text and the bright teal. Each colour has one job; red is kept only for errors, likes and wrong answers. Every colour is a semantic token in `apps/mobile/src/theme/tokens.ts`, never a literal.

**Energy comes from the five learn areas.** Each area owns one vivid colour, and that colour follows its content everywhere: area chips, the feed's area circles, text posts set on a colour block, Explore tiles, course covers, the paper screen's header, the roadmap header. The chrome stays calm (grey page, white cards, ink text); the content is what is colourful. This is the owner's "Instagram formula for education": the page should pull people in, never read like a dull professional network.

#### Colour tokens

```ts
// Light theme (default)
bg            #F0F4F6   // page: cool near-white (snow)
surface       #FFFFFF   // cards, rows, sheets, inputs
elevated      #E9EFF1   // pale grey: pressed, skeletons, progress track
border        #D5DDE1   // card and control outlines
divider       #E4EAED   // hairlines between rows
edge          #BFCAD1   // the 3 dp ledge under raised sheets, feed posts and white blocks
text          #151820   // ink
textSecondary #46505A
textTertiary  #626C76
accent        #0B7A8C   // teal-blue: primary actions, links, progress, done
accentEdge    #075E6B   // the ledge under a teal fill (primary button)
accentWash    #DDF1F3   // pale teal wash
highlight     #EBA10A   // amber: XP, levels, reward marks
highlightWash #FFF3D6
highlightText #8A5A00   // amber for text on light (readable)
practice      #F3C55B   // yellow: practice and exams, ink on it (softened from #F6B829)
practiceEdge  #D9A23A   // the ledge under a yellow block or button
inverse       #151820   // ink: the Up next block (text in white)
inkFace       #262D3A   // a raised ink control (slate, lifted so its ledge shows); same in dark
inkEdge       #07090D   // its near-black ledge; same in dark
bannerFace    #262D3A   // the raised Continue tile's face (dark: #0F4C5C)
bannerEdge    #07090D   // its ledge (dark: #062A33)

// Dark theme: pure black like X "Lights out" / Instagram (owner, 14 Dec 2026: the ink page read navy)
bg #000000 · surface #0F0F0F · elevated #1F1F1F · border #2F3336 · divider #202327 · edge #3A3D41
text #F7F9F9 · textSecondary #ABAFB3 · textTertiary #868A8F · text on fills #000000
accent #2BB3C0 (ledge #178692) · highlight #F0B23A · practice #E2B45A (ledge #A87F30) · Up next block #0F4C5C
inkFace #26282B (ledge #000000) · scrim rgba(0,0,0,0.6)
// The splash, loader and app icon keep the ink #151820: it is baked into the logo artwork.

// Semantic
like #E5484D · danger #D33A40 · alert (unread dot) #EF5350
```

#### Area colours

Each area has four values (`AreaColor` in `tokens.ts`; read them with `useArea(slug)` from `src/theme/area.ts`): **solid** (fills: blocks, covers, selected chip), **on** (text and glyphs on solid), **tint** (badge and icon-tile wash) and **ink** (text on tint or on white).

```
area             solid    on       tint     ink
ml-fundamentals  #0E9F7A  #FFFFFF  #DDF4EC  #0B6E55   glyph ChartLineUp
deep-learning    #6A4CF5  #FFFFFF  #ECE8FF  #4A2FC9   glyph Brain
computer-vision  #F0564A  #FFFFFF  #FFE6E2  #B9342A   glyph Eye
transformers     #F5A70F  #1F1600  #FFF0CF  #8A5600   glyph Lightning
llms             #2A78F0  #FFFFFF  #E2EDFF  #1956BB   glyph ChatsCircle
```

Dark has its own brighter set. An area added later takes one of two spare colours (by slug hash); content with no area (a post without a topic) is light grey `#E3E6E0` with ink text, at the owner's request. **Behind text, colour is always a wash:** every coloured box that holds words (text posts, the paper and roadmap headers, the Explore area spotlight, course covers, the Roadmaps and Trails tiles, the Up next and Start practice banners) uses its colour softened to 24% on the card (`useWash`, `useTextPostPaint` in `src/theme/area.ts`), with black words; the colour itself stays on glyphs, borders and progress fills. Full-strength fills behind words were too loud (owner, 26 Nov 2026). Solid colour remains for controls (buttons, the selected chip) and for boxes without text (the feed's area circles, avatars). People without a photo get a colour (`personColor`), so avatars are never grey.

Shapes: cards and colour blocks 14, buttons and chips 8, badges 4; no pills. Papers, courses and posts are **separate white cards** with a visible 1dp border and a 12dp gap on the grey page, so two items never read as one; rows inside a card use hairline dividers. Feed posts are full-width white cards separated by an 8dp band of page grey.

#### Typography

Two families, loaded together, selected per script:

- **Latin:** Inter (or the system `-apple-system` / Roboto fallback).
- **Paper titles and reading surfaces:** Source Serif 4 (Bengali runs inside it use Noto Sans Bengali).
- **Labels and step numbers:** JetBrains Mono, upper-case for Latin only.
- **Bangla:** Noto Sans Bengali (fallback: Hind Siliguri). Bangla conjuncts and matras need vertical room, so Bangla text gets **line-height 1.6–1.7**, compared with 1.4–1.5 for Latin. Never apply negative letter-spacing to Bangla. Never force uppercase on Bangla (it has no case). Pick Western Arabic numerals app-wide unless a string is explicitly localised otherwise, and be consistent.

Compact, with clear steps between levels (the owner found equal sizes for names and post text flat). Bangla line heights are set per style (`bnLine`).

```
display     26/32  bold      screen titles, area headers
paperTitle  23/29  serif     the paper screen's title
title       18/24  bold      section heads, sheet titles, short text posts on colour
lead        17/24  semibold  the paper's question, big Explore tiles
paperRow    16/21  serif     paper titles in lists
reading     15/23  regular   long post text, paper sections, lessons
body        14/20  regular   comments, descriptions
bodyStrong  14/19  bold      usernames, row titles
label       13/18  medium    buttons, chips, links
caption     12/16  regular   time, topic line, counts, authors
micro       11/14  semibold  badges, tile labels
meta      10.5/13  mono      upper-case labels (Latin only)
```

A feed post is three levels: the username (14 **bold**: account names are always bold, post text never is), then a line with the topic and the time (12, the topic's glyph in its area colour), then the post itself in regular weight and black (15 reading text, or 17 on the area's soft colour for short posts).

Mixed-script lines are common (`Transformer-এর attention mechanism`). Test every text component with a Bangla + English + code-span string: nothing may clip, and nothing may reflow jarringly between languages.

#### Shape, spacing, elevation

- **Spacing scale:** 4dp base: `4, 8, 12, 16, 20, 24, 32, 40, 48`. Screen horizontal padding is 16dp. Nothing uses an off-scale value.
- **Radii:** `xs 4` badges · `sm 8` inputs, chips, buttons · `md 12` thumbnails · `lg 14` cards and colour blocks · `sheet 18` bottom sheets (top corners only) · `full` avatars and the area circles only.
- **Elevation:** show depth with surface colour and a 1dp subtle border, not drop shadows (dark-mode shadows are invisible anyway). Bottom sheets get a 60% black scrim.
- **Icons:** one outline/filled set at 24dp (tab bar 26dp, inline actions 20dp), stroke 1.75–2dp. Pick one library and never mix: outline for inactive, filled for active or engaged states.
- **Avatars:** 32 (comment) · 36 (feed header) · 40 (list rows) · 48 (notification) · 88 (profile header). Always circular, always with an initials fallback on the person's colour.
- **Touch targets:** at least 44×44dp, even when the visible glyph is 20dp.

### 2.4 Screen patterns

**Feed post card**
One row with avatar 40, username (bodyBold) and timestamp (caption), and a three-dot menu right-aligned (Delete for your own post). Image or reel media runs full-bleed to the card edges at 12dp radius, in aspect ratio 1:1, 4:5 or 9:16. Text posts show the caption as the body. The action row below has heart and comment. Then come the like count, the caption with 2-line truncation and a `more` affordance, and `View all 24 comments`. Double-tap the media to like, with a brief heart-scale animation and a light haptic.

**Comments (post comments and paper discussion)**
The same component serves both. Each comment shows avatar 32, username, body and timestamp, with a `Reply` action. Replies sit indented under their parent. The input is pinned to the bottom with the keyboard.

**Reel viewer**
Full-screen vertical paging, snap-to-item, one item per viewport. A right-edge vertical action rail holds the creator avatar (with a + follow affordance), heart + count, comment + count (opens the comments sheet) and three-dot. Bottom-left shows the username and the caption (2 lines, expandable). Tapping toggles play/pause, with no visible chrome change beyond a brief icon. Progress is a 2dp hairline at the very bottom, scrubbable on drag. Pre-buffer the next two items, and never autoplay more than one video's audio.

**Create flow**
A bottom sheet with three rows (Text, Image, Reel), each with a leading icon and a one-line description. Each row opens a full-screen flow with an explicit `Cancel` / `Post` header, never a back-swipe that silently discards work, and always a confirmation before discarding a draft. A text post needs a caption; an image or reel post needs its one file plus an optional caption. A reel longer than 90 seconds is rejected at pick time with a clear message, and the server checks again. Upload progress shows in a persistent, dismissible banner so the user can keep browsing while a video processes. Once posted, it appears on your profile and in your followers' Home feeds; reels also appear on the Reels page.

**Search**
A pill search field (`bg.surface`, 40dp) and results grouped into sections by type: Users, Posts, Topics, Learn items, Courses, Papers. Each section shows its top matches with a `See all`. Typos in usernames and topic names still match. Paper results render as a distinct card with the `brand.research` accent, so they read as a different *kind* of thing, not just another post.

**Learn**
Course cards show thumbnail, title, description and the number of items. External course cards carry an "external" marker and open the outside link in the browser. Learn items are listed and searchable on their own: a video item plays inline, an image item (figure, diagram, flowchart) is pinch-zoomable, and a text item reads as a short article. The course screen lists its items in order and steps through them with a sticky bottom bar: `Previous · step 3 of 8 · Next`. Course progress is not stored in v1.

**Practice**
A topic picker (chips or a list) plus a `Random` option. One question per screen. MCQ shows its options as large tappable rows; a short question shows a text input. After `Submit`, show right or wrong with an icon *and* a colour, the correct answer and the explanation, then `Next question`. Nothing is scored or saved in v1.

**Research list**
Field filter chips across the top (ML, DL, CV, LLM…), a search field, and a `Starting roadmap` entry card. Paper cards show title, authors, year, field and the user's tracker status if saved.

**Paper screen**
A single scrolling page. The header has the title, authors, year and field, an `Open original` link-out (`paper_url`), and a Save control that moves Saved → Reading → Completed. Below it, a prominent `Learn first` button. Then the summary in 11 parts, in this order: Key Idea · Problem Statement · Research Gap · Research Questions / Objectives · Novelty & Contributions · Methodology (numbered steps) · Dataset & Data Sources · Key Findings & Results · Figures (image, caption and explanation, pinch-zoomable) · Limitations · Practical Applications. Since 12 Dec 2026 the built app shows them as parts on the branches of a tree that grows down the page as it scrolls; each opens in a large window with the part laid out by its kind (frontend notes §20). Discussion comes last, with replies.

**Learn first**
The paper's prerequisite topics in order. A topic with learn items shows those items (video, figure or text) so the user can open them. A topic without any shows the topic name and its short summary. A line at the top such as "We have videos for 3 of 5 topics" sets expectations.

**Starting roadmap**
Pick a field, then see that field's papers in reading order: a step number, the paper card, and a one-line note on why it comes at that point. A roadmap may include papers from other fields. Tapping a paper opens the Paper screen.

**Notifications**
A list of follow, like, comment and reply notifications: actor avatar 48, a one-line description and a timestamp, with unread rows visibly marked (a dot *and* a background tint). Tapping goes to the post, comment or profile and marks the notification read.

**Profile**
Avatar 88, display name, username and bio, then counts (posts / followers / following), then `Follow`/`Unfollow` or `Edit profile`. Below that, the `Posts · Papers` tabs: Posts is a 3-column grid with 2dp gutters (reels marked with a small play glyph, text posts as text tiles), and Papers is the reading tracker grouped into Saved, Reading and Completed. Edit profile changes display name, bio and avatar.

**Sign up and log in**
Sign up asks for email, username and password, and nothing else. Errors are inline and specific (username taken, email already used, password too short). After sign-up the user lands on Home.

**Empty, loading, error, offline**
Every list has all four designed. Loading is a skeleton of the real layout (shimmering `bg.elevated` blocks), never a centred spinner on a blank screen. Empty states get an icon, one line of explanation and one action. Errors say what failed and offer `Retry`. Offline shows a persistent slim banner and serves cached content. Treat a slow, flaky connection as the normal case, not the edge case.

### 2.5 Motion and feedback

Fast and purposeful: 150–200ms for taps, state changes and sheet dismissals; 250–300ms for screen transitions and sheet presentation. Standard easing (`ease-out` entering, `ease-in` exiting); springs only for the like animation and sheet drag. Respect `prefers-reduced-motion` and fall back to crossfades.

Use a light haptic on like, follow, saving a paper, submitting a practice answer and triggering pull-to-refresh. Nothing else; haptics on every tap is noise.

Every interactive element has a visible pressed state (opacity 0.7 or a `bg.elevated` fill). No optimistic UI without a rollback path: likes, follows and paper saves/status changes apply instantly and revert visibly with a toast if the request fails.

### 2.6 Accessibility and inclusivity

- Text contrast of at least 4.5:1 for body text and 3:1 for large text, in both themes. Check the accents on both backgrounds.
- Respect the OS font-scale setting up to 200%. No fixed-height text containers. Test the feed card, reel caption and paper sections at maximum scale.
- `accessibilityLabel` on every icon-only control, in the active language.
- Never use colour alone to convey state; pair it with an icon or label (the like heart fills *and* changes colour; a correct answer shows a check *and* turns green).

### 2.7 Performance rules the UI must respect

The feed and the reel viewer are where this app lives or dies on a cheap Android phone.

- Virtualised lists everywhere (`FlashList`, or `FlatList` with a tuned `windowSize`); never map over an unbounded array.
- Memoise feed and reel items; a parent re-render must not re-render the list.
- Images: resized to the size actually displayed, blurhash or progressive placeholders, and explicit width and height to prevent layout shift.
- Video: at most one active decoder plus limited look-ahead buffering; release players as items leave the viewport. Target smooth 60fps scrolling on a 4GB mid-range device.
- Cursor pagination with prefetch at about 70% scroll depth; never offset pagination.
- Cache aggressively and revalidate in the background. The second open of the app should show content before the network answers.

### 2.8 Anti-patterns — do not do these

- Do not invent novel navigation. If a user would have to learn it, it is wrong.
- Do not build anything from the "Left out of v1" list, or scaffold for it.
- Do not add AI-generated content or a narrative AI summary of a paper anywhere in v1.
- Do not use skeuomorphism, heavy gradients, glassmorphism or decorative illustration. The content is the visual interest; the chrome is quiet.
- Do not add a modal, interstitial, upsell, rating prompt or onboarding carousel that is not explicitly specified.
- Do not hardcode colours, spacing, font sizes or English strings.
- Do not ship a screen without its loading, empty, error and offline states.
- Do not reproduce another product's logo, wordmark, icon set, gradient or proprietary assets.

---

## 3. How to work in this repo

- Treat `docs/Prototype v1 — Features, User Flows & Database Schema.md` as the source of truth, and do not edit it. Its appendix SQL is the first migration.
- **Never run `git commit` or `git push`.** The project owner does all git committing. Do not stage files, create or switch branches, stash, reset, rebase, merge or tag either, unless the owner explicitly asks in that message. Reading git state (`status`, `diff`, `log`) is fine. Leave finished work uncommitted and list the changed files in your summary.
- Build **feature by feature**, and test each feature before integrating the next.
- Shared UI primitives live in a single `components/ui` layer with themed tokens; feature screens compose them and never restyle from scratch.
- Enforce authorisation on the server for every endpoint; the client is never the permission boundary. Admin-only actions check `users.role = 'admin'`. Validate and bound every input and every upload.
- Write the migration with the feature, not after it. Later additions are new tables or columns that leave v1's tables intact.
- When something in these files is ambiguous for the task at hand, state the assumption you made in your summary rather than silently choosing.

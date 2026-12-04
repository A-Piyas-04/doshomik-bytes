# Mobile frontend: implementation notes

The record of how the Expo app (`apps/mobile`) was built from the owner's brief of 26 Nov 2026: what was decided and why, what was deferred, and how to finish it. Backend changes made for the app are in [`prototype-2-implementation-notes.md` §2.10](prototype-2-implementation-notes.md#210-backend-support-for-the-mobile-app-migration-007-26-nov-2026).

## Contents

1. [The brief](#1-the-brief)
2. [Decisions](#2-decisions)
3. [The Research design](#3-the-research-design)
4. [How the app is built](#4-how-the-app-is-built)
5. [Verification](#5-verification)
6. [Deferred and follow-up work](#6-deferred-and-follow-up-work)
7. [Known limitations](#7-known-limitations)
8. [Learn and XP redesign (29 Nov 2026)](#8-learn-and-xp-redesign-29-nov-2026)
9. [Reels polish (4 Dec 2026)](#9-reels-polish-4-dec-2026)
10. [Feed polish and the comments sheet (4 Dec 2026)](#10-feed-polish-and-the-comments-sheet-4-dec-2026)
11. [Research, Learn, Explore and Profile polish (4 Dec 2026)](#11-research-learn-explore-and-profile-polish-4-dec-2026)

---

## 1. The brief

- **Loading screen:** the square mark and the wordmark.
- **Shell:** Instagram-like. The Home header has Create (+) on the left, the wordmark in the middle, and the EN/বাং switch and Notifications on the right.
- **Bottom tabs:** Home · Learn · Explore · Reels · Profile.
- **Home:** two sub-tabs under the header, **Feed | Research**.
- **Learn:** our courses and free outside ones (YouTube, Coursera and others) for five areas: ML fundamentals, Deep learning, Computer vision, Transformers, LLMs. It has a **Practice** button.
- **Explore:** Instagram-like, with sub-tabs suited to research and learning.
- **Reels:** the reel posts.
- **Research:** designed from the backend. It must cover every built research feature with few choices per view and a clear flow.
- **Later the same day:**
  - The owner sent two mockups with the instruction "follow this colour theme".
  - The owner restated the design rules: no glass, gradients, glows, pills, card-in-card, accent stripes or repeated oversized cards.
- **Owner's rules for this build:**
  - Don't ask; decide and record.
  - No git.
  - Auth comes last.
  - Production-grade.

## 2. Decisions

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Tabs: Home · Learn · Explore · Reels · Profile.** Practice lives in Learn, Research in Home, Search is the Explore tab | The owner's brief | It overrides the tab list in `project-context.md` §2.2 (updated) and in the Prototype docs (which are never edited). The mockups showed a different tab set (Reels/Learn/Practice/Research/Profile); the instruction was "colour theme", so the written brief's tabs stand |
| **Colour theme from the mockups, shapes from the design rules.** Details: light-first; warm grey page `#F3F4F1`; white surfaces; ink text; deep teal primary `#12755E`; mint washes; amber second accent; ink-filled selected chip; coral unread dot | "Follow this colour theme", plus the restated no-AI-slop rules | Light is the default theme; dark is a full alternative on the logo's ink. Radii: 14 for cards and colour blocks, 8 for buttons and chips, 4 for badges; no pills. All values are in `src/theme/tokens.ts`. Revised by the energy pass below |
| **Type:** Inter (UI), Noto Sans Bengali (every Bengali run), Source Serif 4 (paper titles and course titles), JetBrains Mono (labels, step numbers) | Research should read as "paper"; mono labels echo the slab "D" of the logo | `AppText` splits mixed strings into script runs, so "Transformer-এর attention" uses both fonts and Bangla gets a taller line height. Only the 13 weights used are bundled |
| **One taxonomy:** the five areas are `fields`, shared by every tab's chips | Learn needed areas; Research already had them | Backend migration `…007`. Area names have Bangla versions in `src/features/fields.tsx` (`fieldName`) for the five launch slugs |
| **Language lives on the device** (`prefs.lang`): it switches UI strings, the wordmark and the preferred Paper Card language | There is no `users.locale` on the server | Push and email text stay English (backend §4). Numbers are Western digits in both languages. Relative times and dates are written by hand (`src/i18n/index.ts`), because Hermes `Intl` is uneven for `bn` |
| **i18n:** a typed dictionary (`en.ts` is the source of keys; `bn.ts` must define all of them), not i18next | Small, no runtime cost, and a missing Bangla string fails typecheck | Plurals are separate keys where English needs them |
| **Auth is not built.** The client sends no Authorization header; in development, Settings has an "Act as" switch (admin / learner1 / learner2) that sets `x-dev-user` | The owner's "auth last" rule; the API runs with `DEV_AUTH_BYPASS` | Before release, see §6: sign-in screens, the token store (`expo-secure-store` is already installed), refresh-on-401 in `src/api/client.ts`, logout, delete account |
| **Routing:** custom JS tabs (`expo-router/js-tabs`), a stack per tab, shared screens in the array group `(tabs)/(home,learn,explore,reels,profile)/` | Per-tab back history like Instagram, and a branded tab bar (labels, amber dot) that native tabs can't draw | Every tab layout exports `unstable_settings.anchor` (required since SDK 58.0.26). Create, trail editor, edit profile, the reel viewer and the image viewer are root screens over the tabs |
| **The tab bar stays on Reels** | Hiding it left the tab without a way out | The single-reel viewer (`/reel/[id]`) is full screen with a Back button. Since §9 the bar turns black on the reels feed, and no tab has the amber dot |
| **A reel is never cropped: it plays in a box of its own shape, with its blurred poster filling the rest** (`features/reels/ReelPager.tsx`, `useStage`) | The reels are produced at 864x1080 (4:5). Full-bleed `cover` in a ~9:16 screen scaled them about 1.4x and cut ~15% off each side, slicing every title card mid-word | The box is the largest rectangle of the clip's aspect that fits the screen, so a true 9:16 clip still fills it edge to edge. The rail, caption, mute, progress and tap-to-pause stay on the full screen, not the box. `media.width/height` drives it, falling back to 4:5 when the server has not reported dimensions. Both entry points share it: the Reels tab and `/reel/[id]` opened from the feed. **Revised in §9:** a reel now fills the screen when that costs at most 18% of its width (a 9:16 reel on a tall phone), and the fallback is 9:16 |
| **Sheets are RN `Modal`s** (`ui/BottomSheet`, `ui/ActionSheet`), not form-sheet routes | Form sheets on Android can hide the input behind the keyboard and can't change height reliably. A Modal behaves the same on Android, iOS and the web build used for QA | `confirm()` replaces `Alert` (which does nothing on web). Comments are a pushed screen with the composer pinned above the keyboard, rather than a sheet |
| **Optimistic updates everywhere it matters:** like, save (post and paper), follow, reading step | Spec §2.5 | `src/api/cache.ts` patches the object in every cached list and detail, and restores it with a toast if the request fails |
| **Course steps are walked on the lesson screen** (Previous · 3 of 8 · Next) | The stepper belongs where the reading happens | Next records `PUT /courses/:id/progress`, which also marks those lessons done for Learn first |
| **Uploads continue in the background** (`features/create/uploads.ts`): the create screen closes at once; a banner above the tab bar shows progress, processing, live or failed (with Retry) | Spec: keep browsing while a reel processes | Native uploads use the `expo-file-system` upload task; web uses XHR. Images over 2048 px are resized to JPEG before upload. A reel over 90 s is rejected when picked; the server checks again |
| **Explore:** a search box for everything; while idle, a discovery page (area chips; for a chosen area, a spotlight in its colour with Roadmap and Practice; Trending in research; Learn something new; then a mosaic of posts); suggestions while typing; results in Top · Papers · Learn · People · Posts | "Instagram-like, with research and learning sub-tabs", then "the dullest Explore page ever" | The area lives in the URL (`/explore?area=deep-learning`), so the feed's area circles open Explore on that area. The mosaic is blocks of three; every other block is led by a big tile (a reel first, then an image), alternating sides. Pages are 30 posts, so loading more never reshuffles what is on screen |
| **Energy pass** (owner feedback, 26 Nov 2026: "boring, dull, unenergetic… fonts too big… no distinction between sections… Instagram formula, not LinkedIn") | The first build followed the restraint rules too literally: one accent, rows on one surface, large type | Changes:<br>• **Area colours.** Each of the five areas has a vivid colour (`AreaColor` in `tokens.ts`, `useArea` in `theme/area.ts`, `AreaGlyph` in `features/fields.tsx`), used on chips, badges, the feed's area circles, colour blocks, tiles, course covers and the paper and roadmap headers. Avatars without a photo get a per-person colour.<br>• **Compact type with real steps.** The type scale drops a size, and a post shows the username, the topic line and the text at three distinct levels.<br>• **Separation.** Papers and courses are white cards with visible borders and gaps; feed posts are full-width cards split by grey bands.<br>• **Feed.** A rail of area circles where stories would be. Short text posts sit on their area's colour; longer ones read as text with "more"; counts sit beside the icons.<br>• **Research.** Roadmaps and Trails are solid tiles; the paper screen's header takes its area's colour.<br>• **Learn.** A Continue card, a Start practice banner, carousels of our courses and free courses (`CourseCard`), and lessons grouped in cards with area-tinted icons.<br>• **Explore.** The discovery page above.<br>• Still within the no-slop rules: solid fills only (no gradients, glass or glows), no pills, no card-in-card. The large faded area glyph on covers and headers is the one ornament, and it names the area.<br>• Backend: a topic reference now carries its area (`topic.field`, a slug or null) on posts and learn items, so the app can colour them without another request |
| **Deep links go through `src/app/+native-intent.tsx`** (rules in `src/shell/deep-links.ts`) | Expo Router's matcher sent a cold-start `/paper/:id` to the Explore stack: every shared screen exists in all five tabs, and with no current tab the first in sort order wins. Separately, the API's share links (`/p/:id`, `/papers/:id`, `/courses/:id`) matched no app route and opened "not found" | Share prefixes map to `/post`, `/paper` and `/course`. On a cold start the path is pinned to the content's tab (`/(tabs)/(home)/paper/:id`): research and social screens → Home, Learn and Practice screens → Learn, settings → Profile. Links that arrive while the app is running stay unpinned and open in the current tab, like any in-app push. Unknown URLs, unique routes (`/explore`, `/reel/:id`) and dev-client launch URLs pass through unchanged, and the handler never throws |
| **Lessons open in their real state:** `completed_by_me` from `GET /learn-items/:id` drives Mark as done / Done | The screen kept "done" in local state, so a finished lesson reopened as not done | Mark as done is optimistic (the cached item flips and is restored with a toast on failure). Saving course progress invalidates cached lessons, since the steps reached are now done |
| **Offline strip above the tab bar** (`shell/OfflineBanner.tsx`, state in `lib/connection.ts`) | Cached screens kept showing with no sign that they were stale | Ink strip "You're offline. Showing what was saved."; teal "Back online" for 2.5 s after an outage the user saw. Drops shorter than 1.5 s (switching networks) never show. It reads TanStack's `onlineManager`, the same signal that pauses queries, so the strip and the data never disagree. At startup the network state is read once, because expo-network's listener reports changes only. The strip takes its own space (not an overlay), and toasts move up above it while it shows. It lives in the tab bar, so full-screen screens (create, reel viewer, editors) don't show it; they have their own failure states (the upload banner's Retry, error states) |
| **No research outputs (AI maps) screen** | Nothing generates them yet (Group C isn't built) | When Group C lands: add "Maps" as a fourth Library tab, using the existing `/me/research-outputs` endpoints |
| **The legacy tracker endpoints are not used** (`/papers/:id/status`, `/users/:id/papers`) | Superseded by save + reading steps (Group A) | Profile › Research uses `/users/:id/reading` |
| **Fonts are loaded with `useFonts`** (not the config plugin) | Same family names on Android, iOS and web | The loading screen covers the load |
| **Loading screen:** native splash (the mark on ink), then the JS loader with the same mark and the wordmark rising in. It stays at least 900 ms on a cold start | The brief asks for a loading screen with both logos; without a minimum it would flash | The app mounts underneath, so deep links resolve during loading |
| **App icon, adaptive icon (foreground, background, monochrome), splash and favicon regenerated from `logo/`** | They were the Expo defaults | Generated with sharp. The monochrome layer is the glyph only |
| **Skills installed for this build** (project scope, `.claude/skills/`):<br>• Expo's official set<br>• `vercel-react-native-skills`<br>• `ux-heuristics`<br>• `ui-ux-pro-max`<br>• `mobile-app-ui-design` | The owner asked for the most useful frontend, mobile-UI and UX skills | Removed the bundle extras `ui-ux-pro-max` pulled in (banner-design, slides, brand, design, ui-styling, design-system): they are web, marketing or logo-generation tools, some calling outside AI APIs. `mobile-app-ui-design`'s advice on glows, glass and `rounded-3xl` is overridden by the owner's rules |

## 3. The Research design

The paper is the unit. Every screen answers one question and has one primary action; depth comes from tapping, never from crowding the first view.

```
Home › Research
  1. Library: exactly one row, chosen by where the user is:
       a saved, unread paper      → "Up next" (ink banner) → Paper
       has read papers             → "This month: 2 explored · 1 studied" → Library
       new, no fields picked       → "Pick the fields you care about" → interests sheet → Roadmap
       new, fields picked          → "Start the <field> roadmap" → Roadmap
  2. Reading paths: Roadmaps (staff, one per field) · Trails (made by people)
  3. Papers: area chips (For you appears when interests exist), Trending/Newest, search → list

Paper
  meta · serif title · authors · metrics · Abstract page / PDF / Code
  The question (EN | বাং when both cards exist) + "more questions"
  Before you read  ●●○○○ 2 of 5 ready  → Learn first
  [Summary | Connections | Discussion · n]   (sticky)
     Summary: Problem, Key idea, Method (numbered), Data, Findings, Evaluation, Figures (zoom),
              Limitations, Takeaway, Glossary (expand), Original abstract (collapsed), AI note
     Connections: Builds on · Built on by (intent, influential; Show more) · Similar papers
     Discussion: first comments → the full thread
  Bottom bar: Open paper ↗ (primary) · ○○○ Mark read  →  ●○○ Explored → Reading sheet
  ⋯ menu: Your reading · Add to a trail · Share · Copy link

Learn first   dot meter, "We have lessons for 4 of 5 concepts", one row per concept:
              why it matters, one link (Lesson · 4 min / Note · 2 min / Quiz · 3 questions / Reel · 45 s),
              "I already know this" (Undo). Bottom: Open paper (primary once ready).
Reading sheet Explored → Studied → Reproduced stepper with meanings and dates, "Not started",
              private note (400 characters).
Roadmaps      one screen: area chips, then the timeline (01, 02 …, "Next" on the first unread, the note).
Trails        area chips, rows (title, description, by @user · n papers, বাংলা tag), New trail.
Trail         description, creator, timeline with the author's notes; owner: Edit, Publish/Unpublish,
              Delete; others: Report. Draft and removed banners.
Trail editor  title, description, language, area, papers with notes (up/down to reorder, remove),
              paper picker (saved first, then search). Save draft any time; Publish needs 2 papers.
Library       this month / all time counts; Saved · Read · My trails.
```

The reading dots `○○○ ●○○ ●●○ ●●●` reuse the logo's dot. Labels always come with them, so colour never carries the meaning alone.

**Every Group A feature has a place:**

| Feature | Where it appears |
| --- | --- |
| Collection, chips and trend order (A1, A10) | Research › Papers |
| Search (A2) | Research search; Explore |
| Save (A3) | Row and paper bookmarks |
| Steps and note (A4) | Bottom bar, Reading sheet |
| My papers and stats (A5) | Library; Profile › Research |
| Lineage (A6) | Connections |
| Trails (A7) | Trails, Trail, editor, Add to a trail, report |
| Discussion (A9) | Discussion tab, Comments |
| Learn before reading (A13) | Learn first, plus "Mark as done" on lessons and quizzes |
| Related papers | Connections |
| Roadmaps | Roadmaps |
| Interests | Library row, Settings |

## 4. How the app is built

| Layer | Where | Notes |
| --- | --- | --- |
| Routes | `src/app/` | Routes only. Shared screens in `(tabs)/(home,learn,explore,reels,profile)/` |
| Screens | `src/features/<area>/` | research, learn, social, explore, reels, profile, create, home, viewer |
| UI primitives | `src/ui/` | `AppText`, `Button`, `IconButton`, `Chips`, `SegmentedTabs`, `BottomSheet`, `ActionSheet`, `Toast`, `Skeleton`, `States`, `TextField`, `ScreenHeader`, `Bits` (rows, labels, badges), icons |
| Theme | `src/theme/` | Tokens, type scale, fonts, `ThemeProvider` |
| Data | `src/api/` | Typed client, response types, TanStack Query hooks per area. Only queries marked `meta.persist` go to disk (first pages of feed, papers, fields, me…) |
| Shell | `src/shell/` | Loader, tab bar, tab stack, `nav.ts` (every route push in one place) |
| Device | `src/lib/` | Preferences (zustand + AsyncStorage), haptics, share and outside links, upload (native and web), script splitting |

Every list has its loading (a skeleton of the real layout), empty (icon, one line, one action), error (Retry) and end states. Lists use FlashList, except the reel pager (FlatList, at most 3 players).

## 5. Verification

- **Mobile:** `pnpm --filter @doshomik/mobile typecheck` and `expo lint` pass, with the React Compiler rules on.
- **Android bundle:** `expo export --platform android` builds the Hermes bundle (about 5.3 MB).
- **Web QA:** every screen was rendered in the web build at 390 × 844, in light and dark and in English and Bangla, against the seeded API.
- **Flows exercised in the browser:**
  - saving a paper;
  - setting a reading step;
  - answering a practice question;
  - posting to a paper discussion;
  - the new-user interests sheet;
  - the create menu;
  - the trail editor;
  - search with grouped results.
  - These caught two bugs, both fixed:
    - CORS blocked PUT, PATCH and DELETE for browser clients (backend §2.10);
    - the field name wasn't localised in paper rows.
- **API:** all 65 tests pass, and typecheck passes (including after the `topic.field` addition).
- **Energy pass QA:** every changed screen was re-rendered and reviewed (feed, research, paper, Learn, Explore idle and with an area, library, roadmaps, profile; light and dark). It caught:
  - topic badges wrapping beside the username (moved into the line under the name);
  - area names cut off under the feed's circles;
  - text in small Explore tiles showing past its ellipsis on web (line clamp inside a stretched box);
  - a React Compiler error from picking a glyph component during render (now `AreaGlyph`).
- **QA tooling note:** start the web build for QA without `CI=1`. It turns off Metro's file watching, so edits silently don't reach the browser.
- **Code review** of the whole diff (medium effort). Fixed:
  - Upload retry could post twice. Jobs now carry an id, the media id and the post id: Retry resumes after the last step that succeeded, deletes a post stuck on failed media, and a dismissed job can't overwrite a newer one.
  - The processing wait could hang without end; it now fails clearly after about five minutes.
  - The client could hang on a body that stalled mid-response, and threw raw parse errors on proxy error pages.
  - Already-aborted requests are respected.
  - The follower count is refetched after a follow.
  - Only the first page of each persisted list is written to disk.
  - The seed's sample data no longer depends on the admin being named `admin`.
  - Left as is, on purpose: an unknown area slug in a list filter returns an empty list (asserted in `test/learn-areas.test.ts`).
- **Quick fixes (26 Nov 2026: deep links, lesson state, offline strip):**
  - Mobile typecheck, `expo lint` and `expo export --platform android` pass. The bundle includes the native-intent handler.
  - All 65 API tests pass, with new `completed_by_me` assertions.
  - The deep-link rules were checked against 22 URL forms: custom scheme, App Links, dev-server `/--/`, warm and cold, encoded ids, and paths that are already pinned.
  - Their output was resolved with Expo Router's own `getStateFromPath` over the app's real route tree. That reproduced both bugs (a cold `/paper/abc` landed in `(explore)`, and `/papers/abc` landed on `+not-found`) and confirmed the fix: every rewritten path lands in its intended tab and screen.
  - Typecheck had been failing inside `phosphor-react-native` (its icon source passes `className` to `<Svg>`, which react-native-svg 15.16 doesn't declare). `src/types/react-native-svg.d.ts` declares the prop. Remove that file once either package fixes it.
  - Not yet seen on a device: a cold-start link opening on the tab's root with Back, and the offline strip in airplane mode. Both are added to the device checklist in §6.
- **Not yet verified on a phone.** Native-only behaviour still needs checking on the EAS development build: video playback, upload tasks, haptics, the keyboard over the comment composer, and predictive back on the create screens. See the checklist in §6.

## 6. Deferred and follow-up work

| Item | Why it waits | How to finish |
| --- | --- | --- |
| **One EAS development build** with the new native modules: expo-video, image-picker, image-manipulator, file-system, haptics, localization, web-browser, clipboard, secure-store, network, navigation-bar, keyboard-controller, svg, `@expo/ui`, `expo-dev-client` | Native modules need a rebuild; Expo Go for SDK 58 isn't in the stores | `npx eas-cli@latest build --platform android --profile development`. Every native dependency is already installed, so one build covers the plan |
| **Device checklist** | Can't be checked in the web build | Reels: swipe, autoplay of only one, pause on tab change, mute. Upload of an image and a reel, with the banner states. Comment composer with the keyboard. Discard prompt on create, with predictive back. Pinch-zoom on a figure. Bangla at 200% font size. Light and dark on a Samsung (OEM Bengali fonts). Deep links: with the app closed, `adb shell am start -a android.intent.action.VIEW -d "doshomikbytes://paper/<id>"` opens the paper in Home, and Back goes to the feed; the same with the app open stays in the current tab. Offline: airplane mode shows the ink strip after about 1.5 s, and turning it off shows "Back online", then nothing; a failed action's toast sits above the strip |
| **Android App Links for share URLs** | They need the production domain: the `intentFilters` and the server's `assetlinks.json` (already served by the API, from `ANDROID_PACKAGE_NAME` and `ANDROID_CERT_FINGERPRINTS`) must name the same host | Add `android.intentFilters` (`autoVerify: true`, `https`, the host, path prefixes `/p/`, `/papers/` and `/courses/`) in `app.config.ts` from an env var. The app side already maps those paths (`shell/deep-links.ts`) |
| **The upload banner can cover a toast** | Pre-existing: toasts sit a fixed distance above the tab bar, and the upload banner (56 dp or more) sits inside it. The offline strip's offset is already handled | Put the upload banner's visibility in a store, as `lib/connection.ts` does, and add its height to the toast offset |
| **Auth phase** (sign-up, login, Google, 2FA prompt, logout, delete account, sessions list) | The owner's "auth last" rule | Store tokens in `expo-secure-store`. Add `Authorization` and refresh-once-on-401 in `api/client.ts`. Remove the dev "Act as" switch from release builds (it already shows only in `__DEV__`) |
| **Push notifications** | FCM isn't set up (backend §3.5) | Register the Expo push token with `PUT /sessions/current/push-token` after sign-in |
| **Maps and roadmaps from AI** (Group C) | Not built on the server | Library › Maps, as noted in §2 |
| **Trails: drag to reorder** | Up/down buttons are accessible and need no gesture dependency | Optional, later |
| **Explore and Reels ranking** | Waits for Redis and watch data (backend §3.1) | Swap the query on the server; the app doesn't change |

## 7. Known limitations

- **Bangla names for areas** are kept on the device for the five launch slugs; an area added later shows its English name until `fieldName` learns it, or until fields get a Bangla name column.
- **Signed media URLs** expire after about a day. Persisted feed pages are capped at 24 hours, and refetch on open replaces them.
- **Web is for QA only:** form sheets, haptics and native video caching differ there. The product is the Android app.

## 8. Learn and XP redesign (29 Nov 2026)

The owner asked for Learn, and everything about XP, to be redesigned from scratch. The brief:

- user friendly;
- the app's existing palette, with no new colour variations;
- none of the 20 anti-patterns in [`frontend_anti_patterns.pdf`](frontend_anti_patterns.pdf), on top of the standing no-slop rules.

It replaces the Learn part of the energy pass (§2), and puts the XP backend (`…008`, [implementation notes §2.11](prototype-2-implementation-notes.md#211-xp-levels-and-aliases-migration-008-29-nov-2026)) on screen.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Each colour has one job, from the existing tokens.** Teal is actions, progress and "done". Amber (`highlight`, `highlightText`) is reward only: XP amounts, levels and aliases. One ink block per screen marks the next step. Green and red are right and wrong answers. An area's colour shows only as its name in `area.ink` and the 2 dp underline of the selected area | "Don't add too many colour variations". Amber now always means XP, so it reads at a glance | No area washes, course covers, faded glyphs or icon tiles in Learn any more (anti-patterns #04, #10, #12). Area colour stays strong in the feed, Explore tiles and Research |
| **Learn = Study \| Practice.** Practice moved from a pushed screen into the tab, using the same `SegmentedTabs` grammar as Home. The header shows the level ("LEVEL 2 · 151 XP" over a short bar), which opens Progress | Practice is half of learning; one tap less, and the level is always in view | `/practice` still works (the same pane under a back header) for `go.practice` and deep links |
| **Areas are a text strip, not chips** (`AreaStrip`): words, with the chosen one in ink and underlined in its area colour | "Everything becomes a chip" (#11). It is navigation, not tags | Explore and Research keep `FieldChips` |
| **Lists are rows on one surface; there are no cards in Learn.** Courses, outside courses, concepts, quizzes, steps, levels and the XP ledger are all hairline rows (`Section.tsx`: `Heading`, `Rows`) | #02, #08, #09, #20: the carousels of identical cards and the boxed lesson groups are gone | `CourseCard`, `LearnHome` and `PracticeScreens` were deleted. Explore's "Learn something new" uses the same `CourseRow` (up to 4) |
| **Study** has the Up next ink block (the course you're in and its next step by name, or the first course to start), then Courses, then "Free elsewhere" with each site and its +40, then Concepts. Each concept row shows its kinds of lessons; the lessons themselves are on the Topic screen | One clear next action, and a home you can scan. Course rows show `3/8` and a thin bar once started, and what the course can pay ("up to 120 XP") | The XP figures come from `/xp/rules`, so retuning shows at once |
| **Course** steps carry mono step numbers, a bare check when done and "Next" on the current one. **Halfway +20 XP** and **Finish +50 XP** are marked where they happen. The bottom bar names the next step ("Continue: 3. Softmax, step by step") | The rewards are information, not ornament | `go.course` serves outside courses too |
| **Outside courses get their own page**: the site, Open on the site, and "Finished it? I finished this course (+40 XP)". Undo is "Not finished yet" | The backend now tracks outside courses (`PUT /courses/:id/complete`) | Explore opens these pages instead of the link directly |
| **Quizzes are server runs** (`useStartQuizRun`, then answers with `quiz_attempt`, then `useFinishQuizRun`). The score on Results is the server's | `…008` scores quizzes on the server and pays the quiz bonuses | Practice sets still score on the device and have no run. The session header shows the XP earned so far; segments under it turn teal or red per answer; feedback is a plain section under a rule, not a bordered box |
| **XP feedback in one place.** `onXpGain` (`api/xp.ts`) handles any `xp` in a response: a short "+10 XP" toast, or on a level-up the Level up sheet, with the cached totals updated. Answers show their XP inside the session instead of a toast | The same reaction everywhere, and no toast storm during a quiz | Profile caches are refreshed on a level-up, so the header line updates |
| **The level-up sheet depends on the alias setting.** If the alias is automatic (the default), the new alias already shows, so the sheet says so (Done, or See your progress). If the user picked an alias, it offers "Show on my profile" (back to automatic) | Found in QA: "Show on my profile" would have pinned the alias and stopped it following later levels | |
| **Progress** (`/progress`) shows the level and alias, total and today's XP, a bar with both ends labelled, "149 XP to level 3 · Explorer", the alias shown (Change opens the alias sheet), Recent XP (See all goes to `/progress/history`, grouped by day), Ways to earn and the ladder | One place that explains the whole system | Locked levels are grey with no lock icons; reached ones get a check, the current one "You" |
| **Profile** shows "Level 2 · Learner" under the name (amber); your own opens Progress. **Notifications** render `title_unlocked` ("You reached level 1: Curious", or an alias from the team) and open Progress | XP has to show where people look at each other | |
| **Copy** uses plain verbs, no em dashes and no slogans. Singular forms come from `countKey` (`learn.noteOne`…), since English needs them and Bangla doesn't | #03, #18 | 12 Learn and Practice strings that are no longer used were removed |
| **QA tooling:** no browser tool was available in that session, so QA used a small CDP script (headless Chrome at 390 × 844) against a second API on port 3001 and a web build on 8096 | The running dev servers (3000, 8081) were left alone. CORS allows only 8081 and 5173, so the QA API set `CORS_ORIGINS` for 8096 | Every Learn and XP screen was checked in light, dark and Bangla, and the flows were walked: lesson done, outside course done and undone, a quiz with two level-ups, a wrong answer, the alias sheet, both histories and the notification |

Verification: mobile typecheck, `expo lint` and `expo export --platform android` pass, and the API's 77 tests pass. QA added activity to the dev admin account (151 XP, some lessons done, a quiz run). That is ordinary dev data; `pnpm db:reset` clears it.

### 8.1 Update: tabs, filter and palette (30 Nov 2026)

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Study has three tabs: Courses · External free · Concepts.** Courses holds the Up next block and our courses; External free holds free courses on other sites; Concepts holds the concepts with lessons | The owner's layout. "External free" replaces "Free elsewhere" (`learn.externalFree`) | No section headings inside Study any more: the tab names the list |
| **Areas are a filter, not tabs** (`AreaFilter.tsx`): a funnel button at the right of the Study tab bar and of the Practice bar opens a sheet (All areas, then each area in its colour). While a filter is on, the button turns teal and a line under the bar reads "Showing Deep learning · Clear". Practice's bar says "Questions from all areas" or "Questions from Deep learning". The one filter is shared by Study's tabs and Practice | The owner: the areas "should be filtering options" | `AreaStrip` was removed. The button is icon-only, since three tabs leave no room for an area name. The Up next block also follows the filter, so it never contradicts the list under it |
| **The palette is the owner's of 30 Nov 2026**: ink `#151820`, deep teal `#285763`, teal `#4CA0A3`, gold `#D2A452`, cream `#F1E0C5` (`tokens.ts`). Light: a light cream page (`#F8F0E2`), white surfaces, ink text, deep-teal actions, gold for XP (gold text `#7D5A1A` for contrast), cream tracks and washes, cream text on the ink Up next block. Dark: the ink page, cream text, the lighter teal as the accent, and a deep-teal Up next block | "The colour palette we're gonna use" | App-wide, since every screen reads the tokens. Red stays only for errors, likes and wrong answers. The area colours are unchanged; they stay the content's colour. `app.json`'s splash and icon background is `#151820`; the native splash updates with the next build |
| **"I finished this course" pays 1 XP** (backend `…009`) | Self-reported, so it could be claimed just for XP | The app shows "+1" from `/xp/rules`, with no client change |

QA: light, dark and Bangla in the web build at 390 × 844 (each Study tab, the filter sheet, filtered Courses, External free and Practice, Home and Profile in the new palette). Mobile typecheck, lint and Android export pass; API 78 tests pass.

### 8.2 Videos, interactive lessons and diagrams (30 Nov 2026)

The owner: courses were "nothing but just a simple text", video is necessary, and lessons should also come as a "designed diagram or flow" so people can easily understand and study. Backend: implementation notes §2.13.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Two lesson kinds, Interactive (hand-tap icon) and Diagram (flow icon)**, in every list, course step and concept count ("2 videos, 1 note, 1 interactive, 1 diagram") | Learners see what a step asks of them before opening it | `KIND_ICON`/`KIND_LABEL` in `rows.tsx`; keys `learn.interactive`, `learn.diagram` and their counts, in both languages |
| **`HtmlLesson`** shows the page at full width on the page colour, as tall as the page reports, so the lesson scrolls as one. The instruction (the item's text) sits above it; the bottom bar is unchanged (Mark as done, or the course stepper) | A frame with its own scroll inside a scrolling screen is hard to use on a phone | Native: `react-native-webview`, so the **development client needs a rebuild**. Web: a sandboxed `iframe`. The theme follows the app's (the page reloads on a switch) |
| **Lesson videos keep their shape** (portrait demo videos fill the phone's width, at most 70% of the screen tall) and show their poster with a play button | A fixed 16:9 box made portrait lessons small | Any video with a known `media.width`/`height` benefits |
| **Courses now mix kinds**: every area has a course that alternates a video, something to try or study, and the short note | The owner's point about how a course is taught | Content only, from `db:seed`/`db:seed-demo`; no screen change |

### 8.3 XP visuals: alias emblems and the level-up celebration (30 Nov 2026)

The owner: everything about levels and aliases was "very dull, plain texts", aliases had no visual avatar, and reaching a level showed "like a simple notification" when it should be a pop-up with congratulations and light confetti. They also asked for any other XP, level or alias place that needed an upgrade. The brief kept the 20 anti-patterns and the 30 Nov palette.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Every alias has an emblem** (`features/xp/Emblem.tsx`, `emblems.ts`): a crest drawn with `react-native-svg` plus one Phosphor glyph. The shape and its material show the tier: levels 0 to 3 a cream hexagon with a deep-teal rim; 4 to 6 a teal shield; 7 to 9 a deep-teal 8-point rosette with a gold rim; 10 and up an ink 12-point seal with a gold rim. Team aliases (no level) are a gold medallion with deep-teal ribbon tails and a serif "D", the brand mark | An alias needs a picture people can collect and recognise; the shape changing with rank makes progress visible at a glance | Colours are the five palette colours only (`brandColors`); no gradients, glows or shadows. From 40 dp the crest gets a 1 dp inset line and the glyph a per-tier wash (duotone); smaller sizes use the bold glyph. Never Phosphor's `fill`: it draws some glyphs (QuestionMark, Spiral) inside a solid box |
| **Glyphs by slug**: Newcomer Plant, Curious Lightbulb, Learner BookOpen, Explorer Binoculars, Problem Solver PuzzlePiece, Builder Hammer, Pathfinder Signpost, Deep Thinker Spiral, Trailblazer Flame, Sage Tree, Visionary Lighthouse, Pioneer FlagBanner, Luminary Sun | A journey from a sprout to a tree to the sun. The set avoids the area icons (Brain, Eye, Lightning, ChartLineUp, ChatsCircle, Compass) and the streak's Fire, so an emblem never reads as a topic | A level added later by migration with a new slug gets a StarFour on its tier (its level comes from the call, or from the cached `/levels`); add its glyph to `LEVEL_GLYPH` in the next release |
| **No backend change.** Emblems are keyed by the title slug on the device | Level slugs never change (`PATCH /admin/titles/:slug` renames, it can't re-slug), and every surface already gets the slug: `/levels`, `/me/titles`, `/me/xp`, profiles' `xp.title`, `XpGain.level_up.title` and `Notification.title` | Deferred: a `titles.emblem` column, only if staff want to pick art per team alias. Today all team aliases share the medallion |
| **The level-up is a centred dialog** (`LevelUpCelebration.tsx`, replacing `LevelUpSheet`): "Congratulations!", the new emblem at 112 dp, LEVEL n, the alias, one line, and the same two button sets as before (automatic alias: Done or See your progress; pinned alias: Show on my profile or Not now) | The owner asked for a pop-up with congrats, not a notification-style sheet | Motion, once: the emblem springs in from 0.6 and one burst of 32 paper bits in gold, teal and deep teal (cream instead of deep teal on the dark theme, since cream vanishes on the white panel) rises from it, falls and fades in 1.8 s (`Confetti.tsx`, Reanimated, pieces from a seeded generator so render stays pure). With reduced motion on, neither plays. The success haptic stays. Screen readers hear "Congratulations! Level n: alias". The `motion` token note now allows this spring |
| **Progress puts the level on the screen's one banner block** (ink in light, deep teal in dark): the emblem at 72 dp, LEVEL n, the alias in gold, total and today, then the bar in gold on a faint cream track (`bannerTrack`, the cream at 20%) | The head was the plainest part of the screen. XP is gold's job, and the deep-teal accent can't be read on ink | The "On your profile" row shows that alias's emblem. **The ladder** is a column of emblems: reached ones in full colour with a check, the current one in gold with "You", the rest as outlines (no lock icons), each row reading "Explorer / Level 3 · 300 XP" |
| **Emblems wherever an alias or level shows**: the alias sheet (40 dp, "Your level's alias" shows the current level's), the Learn header meter (30 dp), the profile line on your own and other people's profiles (28 dp, the alias they show), `title_unlocked` notifications (48 dp, in place of the avatar, which was always your own) and Practice results (40 dp) | "XP has to show where people look at each other" (§8), now with a picture | |
| **XP history marks levels reached** in the ledger: the emblem in the amount column, the alias, "Reached level n" (or "From the team"), placed by each alias's `unlocked_at` from `/me/titles` | The history read as a list of +10s; the moments that matter were missing | An alias shows only once the loaded awards reach back to it, so it never sits above awards still to load, and never after a failed load (Retry must show). Level 0 is skipped (nothing was reached). Seeded and backfilled accounts can show several at the backfill time |
| **The XP toast says how far the next level is**: "+10 XP · 236 XP to level 5" | Each award now points at the goal | The threshold comes from the cached `/me/xp` or `/levels`; with neither cached it stays "+10 XP" |
| **Deferred: emblems next to authors on posts and comments** | `userSummary` (author and actor on every post, comment, trail and notification) has no XP; adding it means a join to `user_xp`, `levels` and `titles` on the feed and comment queries, the hottest paths, before Redis | To finish: add `level` and `title_slug` to `userSummary` via one lateral join, cache it with the feed page, and render a 16 dp `Emblem` after the username in `CommentRow` and `PostCard` |
| **Deferred: a celebration for team-granted aliases** | They arrive by the worker as a `title_unlocked` notification, with no response to react to | To finish: when the notifications list loads an unread `title_unlocked` with `level: null`, open the dialog once (remember the id in prefs) |

QA (web build at 390 × 844, a second API on 3001 and the build on 8096, as in §8): every emblem at 24, 30, 36 (outline), 48 and 112 dp in light and dark; Progress, the ladder, the alias sheet, XP history, the Learn header, the profile and notifications in light, dark and Bangla. The real flow: the dev admin was moved to 494 XP with a staff grant ("Local QA: set up a level-up check"), then finishing a note from the app opened the celebration for level 4 with the burst; Show on my profile switched the alias back to automatic; the next note showed "+10 XP · 236 XP to level 5". Reduced motion showed the dialog with no confetti and no pop. That is ordinary dev data; `pnpm db:reset` clears it. Mobile typecheck, `expo lint` and `expo export --platform android` pass.

## 9. Reels polish (4 Dec 2026)

The owner sent a design review of the Reels page in eight parts: the action rail, background contrast, creator info and caption, the bottom bar, the header, video presentation, spacing, and micro-interactions. Most of it is done as suggested. Where a suggestion broke the standing rules (no pills; only avatars are circles; amber is XP only), the rule won and the table says what was done instead. Files: `features/reels/ReelPager.tsx`, `features/reels/ReelsScreens.tsx`, `shell/BrandTabBar.tsx`, `shell/TabStack.tsx`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **A reel fills the screen when that costs at most 18% of its width** (`MAX_FILL_CROP` in `useStage`); otherwise it keeps its whole frame on the blurred backdrop. The fallback shape, when the server hasn't sent dimensions, is now 9:16 | Every reel is now produced at 1080 × 1920. A tall phone's area above the tab bar is about 0.49 wide to 1 tall, narrower than 9:16, so the "never crop" rule (§2) letterboxed every reel with a 50 dp dark band above and below. Those were the "abrupt bands" and "letterboxing" in the review. Filling costs 6% a side, inside the margin the reels keep clear | Updates the §2 row "A reel is never cropped". A 4:5 clip would lose about 38%, so it still keeps its frame. The blurred backdrop now overhangs the reel by 64 dp, because a CSS blur (web) fades an image's own edges to transparent |
| **Legibility from scrims and shadows, not boxes.** Eased gradients with six stops (no visible band): one at the top (safe area + 112 dp) and one at the bottom (half the reel, at most 440 dp). White glyphs get a soft drop shadow (`filter: drop-shadow`), and words get a text shadow. The middle of the video is never darkened, and the backdrop shade dropped from 45% to 30% | The review's "biggest visual problem": the interface vanished on light frames | `filter` draws on Android 12+ and the web; on iOS the scrims and text shadows carry it |
| **The rail** is Like, Comment, Share, Save, ⋯: Phosphor outlines at 28 dp, filled when on (like red, saved teal, both from the dark palette). Counts are 12 dp semibold, tight under the glyph, and hidden at zero (as on feed cards). The rail is 44 dp wide, 12 dp from the edge, centred under the header's camera button. Gaps are 20 dp from glyph to glyph, and the touch area comes from `hitSlop` rather than padding, so the rhythm doesn't change with or without a count | "Generic icons, inconsistent weight, tiny disconnected counts" | Share opens the system sheet; it stays in the ⋯ menu too. The avatar moved off the rail into the creator row |
| **Creator row:** avatar 32, username 14 semibold, then Follow (outlined, radius 8). Follow shows only when the author isn't followed, and after a tap it stays as "Following" or "Requested" for that reel, so the tap visibly lands. Tapping "Following" asks before unfollowing, as on the profile | "Flat hierarchy, disconnected metadata" | The state comes from the author's profile query (`useUser`), the same cache `useFollow` updates, so the reel and the profile always agree. It costs one `GET /users/:id` per new author among the current reel and its neighbours (cached 60 s). **Deferred:** add the viewer's `follow_status` to the author on `/reels` to save that request; do it with the reels ranking work (§6) |
| **Caption:** two lines ending in an inline "… more". An invisible full copy reports where its lines break (`onTextLayout`). The web build has no line events, so it estimates the breaks from the width (7.6 dp a glyph). When the second line is blank (a title, then a paragraph), "… more" follows the first line, so it never sits alone. Expanded, the caption grows with a 200 ms layout transition, scrolls within 40% of the screen, and the video dims 35% behind it; a tap anywhere folds it | "Replace the standalone … with inline more". The seeded captions are "Title\n\nBody", which put a lone "…" on line two | The caption stops 72 dp from the right edge, so it never runs under the rail |
| **The topic is a link, not a pill:** the area's glyph in its colour, the name, and a caret, on 16% white at radius 8 | The review asked for a pill; pills are banned (§2, anti-pattern #11) | Opens the topic, as before |
| **Header:** the title at `display` (26 dp bold, like the Learn and Explore titles) rather than the suggested 22 to 24; Camera instead of a bare plus; the sound switch moved from each reel into the header row (one switch for every reel), as a 36 dp face on 35% black at radius 8, not a circle. The header has a fixed height under the safe area and no bar behind it | Same size as the other tabs' titles. Only avatars are circles (§2). The mute button used to float on each reel under the header, at a fixed offset | **The status bar is light on Reels** (it was dark icons on black in the light theme), following focus, since the tab stays mounted. The single-reel viewer has Back on the left and the sound switch on the right |
| **The tab bar turns black on the reels feed** (the path is `/reels`): white for the active tab, 60% white for the rest, no top rule. A screen pushed in the Reels tab (a profile, comments) gets the normal bar. **The amber dot under the active tab is gone everywhere**: the active tab is the filled icon with a full-strength semibold label. Icons are 24 dp, and the profile avatar's ring no longer makes its box taller | "The white navbar breaks the immersive experience". Amber is XP and reward only (§8), so the dot broke that rule | Supersedes "labels, amber dot" in the §2 routing row. `highlight` no longer has a tab job |
| **Motion, all short:** like and save bounce once when turned on, and every rail glyph dips while pressed. Double-tap likes, with a heart that pops where the finger landed and then lifts and fades; a single tap waits out the 260 ms double-tap window, so a like never also pauses. While paused, a play mark stays in the middle. The progress line glides between the player's quarter-second updates. A reel you swipe away starts from the beginning next time, the next three posters are fetched ahead, and a hard fling moves one reel at a time (`disableIntervalMomentum`) | "A significant portion of the premium feeling comes from motion" | Haptics unchanged: like and follow only (`lib/haptics.ts`). **Comments rise from the bottom** in every tab stack (`TabStack`), but stay a pushed screen (the §2 reason: the composer must sit above the keyboard on Android). **Done in §10:** on the reels feed, comments now open in a sheet over the still-playing reel; everywhere else they stay a pushed screen |

QA: the web build at 412 × 892 (2×), through a small CDP script against the running dev servers (API 3000, web 8081): the feed, the collapsed and expanded caption, a double-tap like, pause, and comments opened from the rail, with no console errors. The test like was removed afterwards through the API. The Follow button wasn't seen, because every seeded account already follows the only reel author. Mobile typecheck, `expo lint` and `expo export --platform android` pass. **Still to check on a phone:** the drop shadows (Android 12+), the line breaks behind "… more", the layout transition, restarting from the beginning, and the light status bar.

## 10. Feed polish and the comments sheet (4 Dec 2026)

Two requests from the owner. First, reel comments should open in a real bottom sheet over the reel. Second, a design review of the news feed in eleven parts: the post header, the area circles, reactions and counts, media, the comments page, the home header, the Feed and Research tabs, separation between posts, dark mode, the bottom bar, and micro-interactions. As in §9, the standing rules won where a suggestion broke them, and the table says what was done instead.

Files: `features/social/CommentsSheet.tsx` (new), `features/social/CommentThread.tsx` (new), `features/social/CommentsScreen.tsx`, `features/social/PostCard.tsx`, `features/social/FeedPane.tsx`, `features/social/SuggestedPeople.tsx`, `features/home/AreaRail.tsx`, `features/home/HomeHeader.tsx`, `app/(tabs)/(home)/index.tsx`, `features/reels/ReelPager.tsx`, `shell/BrandTabBar.tsx`, `ui/SegmentedTabs.tsx`, `ui/MoreText.tsx` (new), `ui/Pop.ts` (new), `ui/Avatar.tsx`, `ui/noOutline.ts`, `ui/icons.ts`, `theme/tokens.ts`, `i18n/en.ts`, `i18n/bn.ts`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Reel comments open in a sheet over the reel**, which keeps playing in the top 28%. The sheet is an RN `Modal` (as in the §2 "sheets are Modals" row) with a 25% black scrim. It takes 72% of the screen, slides up in 260 ms, follows a drag on its header, and closes on a drag past a quarter of its height, a downward flick, a tap above it, or Back. The composer rides above the keyboard through `react-native-keyboard-controller`, which also follows a Modal's own window on Android. The area above the sheet is the close target, laid out in the same column as the sheet rather than under it, so no full-screen layer blocks the tap | The owner asked for it. The §9 deferral named `@expo/ui`'s `BottomSheet`. A Modal works the same in Expo Go, the development build and the web QA build, and the screen keeps its focus, so the pager doesn't pause | Comments from the feed, a post and a paper's discussion are still a pushed screen. Both use the same `CommentThread` (list, empty state, composer), so the two can't drift apart |
| **The comment composer:** your avatar, then one field (page colour, radius 12, no border) with Post inside it on the right. The avatar and Post sit centred on a one-line field and stay on the last line as the field grows. Post is a 32 dp square that fills with the accent once there is text (200 ms), with the glyph switching from tertiary to `onAccent`. The empty state reads "Start the discussion" / "Ask a question or share what you learned." | "The field looks like a web form; the avatar and input don't align; the send icon feels disconnected" | The paper discussion keeps its own empty line. New i18n keys `comments.emptyTitle` and `comments.emptyBody` replace `comments.empty` |
| **The post header:** avatar 40 (was 36), 12 dp above and below, 12 dp from avatar to text. The username is 14 semibold. Under it, the topic in its area's colour with a 14 dp glyph, a spaced "·", then the time in tertiary. ⋯ is 24 dp bold in a 44 dp target, lined up with the 16 dp content edge | "Compressed header, weak metadata hierarchy, tiny category icon, weak menu" | The area colour is used as text here, one of the two jobs §2 allows it |
| **The media box is never taller than 4:5** (and never wider than 1.91:1). When filling it would cut more than 8% of a picture, the picture shows whole, centred over a blurred copy of itself. Every reel (9:16) shows this way in the feed | "Previews are too tall", and "do not force cropping on educational videos with diagrams or text". The old box was 4:5 too but cropped a 9:16 poster by 29%, which cut titles | The blur uses the small thumbnail and overhangs the box by 40 dp, for the same CSS blur edge reason as §9 |
| **Reel posters get a play mark and the running time.** The mark is a 56 dp square at radius 12 on 50% black, with the triangle nudged right 2 dp so it reads as centred. The time ("0:36") is in the bottom-right corner on the same black at radius 4. A pulsing block fills the box until the picture loads, and the box has its final size from the start | The review asked for a translucent round control. Only avatars are circles (§2), so it is a rounded square | The time comes from `media.duration_seconds` and is left out when the server has none. The full-screen viewer starts on the same poster frame the card showed, so opening a reel goes from the poster to its first frame in place. **Deferred:** a shared-element zoom from the card into the viewer (expo-router has no shared transitions yet) |
| **Actions:** 26 dp Phosphor outlines (filled when on), each in a 44 dp target 4 dp apart, with the first glyph on the 16 dp text edge. Like and save bounce once when turned on, and every glyph dips while pressed (`ui/Pop.ts`, the same feedback as the reel rail). **Counts moved under the row:** "128 likes" (14 semibold), then the caption, then "View all 12 comments" or "View 1 comment" in secondary | "Thin, undersized icons; no engagement metrics" | Counts now appear in one place instead of beside each icon. **Deferred:** a likes list behind "128 likes" (there is no endpoint for it) |
| **The caption is two lines ending in an inline "… more"**, with the username as a bold lead-in. "more" is semibold in the secondary colour, which keeps it readable in dark mode. The reel caption and the feed caption now share one component (`ui/MoreText.tsx`, the §9 logic moved out of `ReelPager`). Long text posts keep their seven lines, with a semibold secondary "more" | "Username and caption merge; a lone ellipsis; truncation barely visible in dark mode" | A card's folded state, and its media loading state, use FlashList's `useRecyclingState`, so a recycled card never shows the previous post's state |
| **Posts are separated by the page colour, with no lines.** The top and bottom hairlines are gone; 8 dp of page colour sits between posts, and between the area rail or the suggestions and the first post. Posts stay edge to edge with no radius | "Too many separator lines" | The suggestion tiles keep their outline, now in `divider` |
| **Area circles:** a 1.5 dp ring (was 2.5) around a 58 dp circle with a 3.5 dp gap, and every glyph is the bold outline at 24 dp (was a mix of fills at 26). Labels are 12 semibold in an 88 dp slot, 8 dp apart, so "Deep learning" fits. The first ring starts on the 16 dp edge and the row has the same space at its end. The row decelerates fast, and a press dips the circle | "Heavy rings, inconsistent icons, crowded labels, an abrupt end" | Area colours and circles unchanged, as the review asked |
| **Home header:** Create is now `PlusSquare` at the bell's size and weight (24 regular), so the two read as one set, and both dip while pressed. The unread count is a number ("4", "9+") on the bell's upper right, in a radius-4 badge with a page-colour border. Language is a 32 dp segmented control: a thumb slides 200 ms to the active language, which is bold. Both sides of the header are the same width (120 dp), so the wordmark is centred, and the glyphs sit on the 16 dp edge | "Plus too heavy, badge misplaced, language toggle unrefined, logo and controls unbalanced" | The badge is a rounded square, not a circle or a pill (§2). The thumb is the lighter colour of the two in either theme, so it reads as raised |
| **Feed and Research tabs:** the 2 dp accent underline slides 260 ms to the selected tab. The selected label is bold in the text colour; the others are medium in tertiary. Each label reserves the width of its bold form (an invisible copy), so a switch never nudges its neighbours. A pane fades in over 200 ms when it is shown again, and both stay mounted, so each keeps its scroll | "Better contrast, slightly heavier active weight, a smooth sliding underline, no layout shift" | `SegmentedTabs` is shared, so the paper sections, Library, Learn, Explore and Profile tabs get the same slide. Reduced motion jumps instead of sliding |
| **Dark mode and quiet text:** `textTertiary` is darker in light (#686D74: 5.2:1 on the surface, 4.6:1 on the page) and lighter in dark (#958D81: 4.9:1 on the surface; it was 4.0:1 and failed AA for captions). Lines near content use `divider`, not `border` | "Raise muted-text contrast; make borders less prominent; no new dark palette" | Changes every tertiary label in the app, all toward AA. No new colours |
| **The bottom bar:** every glyph 24 dp, 4 dp above its label; active is the filled icon with a semibold label, inactive the outline with a medium tertiary label (now AA). A press dips the glyph. The top rule stays, but as the soft `divider` | The review asked to remove the border. Posts and the bar share the surface colour, so without a rule the last post ran into the bar | On the reels feed the bar is still black with no rule (§9) |
| **Avatar initials:** semibold (was bold), 38% of the size, with slight tracking | "The avatar looks like a generic placeholder" | Photos are unchanged; initials keep their per-person colour |
| **Smaller motion and feedback:** pull to refresh gives the light haptic tick (one of the moments `lib/haptics.ts` allows). The feed skeleton now has the card's shape: header, a 4:5 block, the action row, two lines | Part 11 of the review | Infinite scroll and scroll position were already in place (`onEndReachedThreshold` 1.5; panes stay mounted) |
| **Web-only fixes found in QA:** inputs showed Chrome's focus ring, because its default is `outline-style: auto`, which ignores a zero width, so `noOutline` also sets the style to none. A multiline field started two rows tall, so the comment field asks for one row on web. An SVG glyph painted under an absolutely positioned fill, so the send glyph sits in a View | The web build is the QA surface | Phones were not affected by any of the three |

QA: the web build at 412 × 892 (2×), through the CDP script from §9 against the running dev servers (API 3000, web 8081). Checked: the feed in light and dark, then likes, comments, a liked and saved post, and "1 like" / "View 1 comment". Every seeded post has zero likes and comments, so those were shown by patching the feed response inside the test browser; nothing was written to the database. Also checked: the area rail; the header with the count badge and the language switch (English and Bangla); the Research switch; the pushed comments screen; and the comments sheet over a reel. For the sheet: opening it, the reel still playing behind it, typing (Post turns teal), closing it with a tap above, closing it with a drag past a quarter, and a short drag springing back. There were no console errors. Mobile typecheck, `expo lint` and `expo export --platform android` pass. **Still to check on a phone:** the keyboard with the sheet open on Android (keyboard-controller inside a Modal), the blur cost in a long feed on a low-end Android phone, where "… more" lands on native line breaks, and the pull-to-refresh haptic.

## 11. Research, Learn, Explore and Profile polish (4 Dec 2026)

The owner asked for the same fixes on the Research pane, Learn, Explore, Profile, and the screens reached from Profile (Settings, Saved posts, Blocked accounts, Edit profile, Progress, XP history, the alias sheet). No new review came with it, so the §10 points were applied where they fit: lines and boxes only where they carry meaning, one icon system, visible press feedback, skeletons in the shape of the content, and empty states that say what to do. Most of it is in shared components, so every screen that uses them changed too. The §8 Learn rules (rows on one surface, no cards, no icon tiles) and the §2 Research cards stay.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **`border` outlines controls; `divider` separates content.** Chips, fields, radios and timeline nodes keep `border`. Header rules, group and list edges, paper cards, the Library and profile stats, and the bottom bars of the paper, Learn first, trail editor and post screens now use the softer `divider` | §10's "make borders less prominent", applied app-wide. The two colours had no rule, so screens mixed them | Paper cards now have a hairline in `divider`: in light the white card on the cream page is its own edge, and in dark the line keeps the card visible |
| **Pressed rows and cards show.** `Tap`'s `fill` press state is now `elevated`. It used `surface`, which was invisible on white rows and on cards (paper cards, Learn rows, Settings rows, notifications) | Spec §2.5: every interactive element shows when it is pressed. The `elevated` token is already documented as "pressed states" | Applies to all 26 `fill` call sites |
| **Every `IconButton` dips while pressed and bounces once when it turns on** (`usePop` from §10), instead of dimming. A paper's bookmark now behaves like a post's | One feedback for every icon control | Disabled buttons still show at 40% |
| **Secondary and danger buttons are a quiet `elevated` fill with no outline** (Edit profile, Following, Unblock, Retry, Previous…) | A column of outlined buttons read as boxes; the fill still reads as a button on the page, on white and on the dark theme | `Button` only; primary and ghost unchanged |
| **Pushed-screen headers:** the title is 17 semibold (`lead`, was 14 bold), and the back glyph and the right-hand actions sit on the 16 dp content edge. With no back button, the title starts on that edge. Profile's own header shows the username at 18 bold (`title`) on the same edge | "Weak presence" and alignment points from the §10 header review | All `ScreenHeader` screens. Learn's header is now the standard 52 dp (was 58), like Home and Reels, so switching tabs never shifts the content |
| **No icon tiles and no icon circles.** `NavRow` shows a bare 22 dp glyph (it had a bordered 40 dp box), and so does Settings' private-account row. Dividers start at the text (`NAV_TEXT_INSET`). The Roadmaps and Trails tiles drop the circle around their glyph | Anti-pattern #10 (icon tiles), which §8 already removed from Learn. Only avatars are circles (§2) | Settings, the Research desk rows and anything else that uses `NavRow` |
| **Settings: Language and Theme are a segmented control** (`ui/Segmented.tsx`): equal segments on a 36 dp track, with a raised thumb that slides 200 ms to the choice. It is the same shape as the language switch in Home's header. The thumb is the lighter colour in either theme | They were chips, and chips are for filtering lists (anti-pattern #11) | "Act as" (development only) stays as chips |
| **Learn's area filter is a bare funnel glyph in a 44 dp target** (it was an outlined box), on the 16 dp edge. With a filter on, it fills teal on a teal wash. The "Showing … · Clear" line is unchanged | One icon system: no other icon control has a box | Practice's bar uses the same button |
| **Explore:** on the discovery page, the search band and the area chips share one surface with one rule under both (there were two). The search field is 44 dp, the height of every header control. The "Learn something new" glyph is ink, like "From the community". "Trending in research" keeps its amber fire, since it matches the Trending tag on papers. The play mark on reel tiles has a soft shadow, so it shows on light frames | Too many separator lines; inconsistent icon colours. The white play mark was invisible on the cream-paper reels | |
| **Loading skeletons in the content's shape:** paper cards (`PaperCardsSkeleton`) on Research, and a three-column grid (`GridSkeleton`) for the Explore mosaic, profile posts and saved posts. Each was a generic list of rows before | No layout jump when the content arrives | Other lists keep `RowsSkeleton`, which already matches rows |
| **Empty states say what to do:** Saved posts reads "Nothing saved yet / Tap the bookmark on a post to keep it here." Your own empty profile reads "No posts yet / Share what you're learning…" | Same review point as the §10 comments empty state | New keys `set.savedEmptyTitle` and `profile.noPostsTitle`; `set.savedEmpty` was reworded |
| **Profile › Research shows a month's gain only when there is one** ("+2 this month") | "+0 This month" under all three numbers was noise | New key `profile.monthGain` |
| **Pull to refresh gives the light haptic tick on every list that has it:** Research, Explore, Learn's Study and Practice, Profile, Progress, Trails and Notifications | §10 added it to the feed; one gesture, one feel | `lib/haptics.ts` already allows it |

QA: the web build at 412 × 892 (2×) with the CDP script, against the running dev servers. Screens checked in light: Research (top and scrolled), Learn (Courses, Concepts and Practice), Explore, Profile (Posts and Research), another person's profile, Progress, the alias sheet, XP history, Settings, Saved posts, Edit profile, Blocked accounts, Library, Roadmaps, Trails, a paper and a course. Research, Learn, Explore, Profile, Settings and XP history were also checked in dark. A held press on a paper card shows the new fill. There were no console errors, and nothing was written to the database. Mobile typecheck, `expo lint` and `expo export --platform android` pass. **Still to check on a phone:** the icon-button dip with a real finger, and the segmented thumb's slide.

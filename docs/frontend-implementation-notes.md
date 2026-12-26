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
12. [Learn redesign from the design review (4 Dec 2026)](#12-learn-redesign-from-the-design-review-4-dec-2026)
13. [Practice as a learning loop, from the Practice UX review (4 Dec 2026)](#13-practice-as-a-learning-loop-from-the-practice-ux-review-4-dec-2026)
14. [Explore redesign, in the Practice review's language (5 Dec 2026)](#14-explore-redesign-in-the-practice-reviews-language-5-dec-2026)
15. [Practice off the Learn tab, course exams and concept exams (5 Dec 2026)](#15-practice-off-the-learn-tab-course-exams-and-concept-exams-5-dec-2026)
16. [Courses without text steps: worked-example boards and chapters (5 Dec 2026)](#16-courses-without-text-steps-worked-example-boards-and-chapters-5-dec-2026)
17. [White, teal-blue and yellow: the palette made clear, and sheets with a ledge (5 Dec 2026)](#17-white-teal-blue-and-yellow-the-palette-made-clear-and-sheets-with-a-ledge-5-dec-2026)
18. [Research in the tab bar, Reels from Home's header (5 Dec 2026)](#18-research-in-the-tab-bar-reels-from-homes-header-5-dec-2026)
19. [One depth language on every screen (5 Dec 2026)](#19-one-depth-language-on-every-screen-5-dec-2026)
20. [The paper in 11 parts: the tree and the part window (12 Dec 2026)](#20-the-paper-in-11-parts-the-tree-and-the-part-window-12-dec-2026)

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
| **Tabs: Home · Learn · Explore · Reels · Profile.** Practice lives in Learn, Research in Home, Search is the Explore tab | The owner's brief | It overrides the tab list in `project-context.md` §2.2 (updated) and in the Prototype docs (which are never edited). The mockups showed a different tab set (Reels/Learn/Practice/Research/Profile); the instruction was "colour theme", so the written brief's tabs stand **Superseded 5 Dec 2026 (§18):** Research is a tab in Reels' place, and Reels opens from Home's header |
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
| **Deep links go through `src/app/+native-intent.tsx`** (rules in `src/shell/deep-links.ts`) | Expo Router's matcher sent a cold-start `/paper/:id` to the Explore stack: every shared screen exists in all five tabs, and with no current tab the first in sort order wins. Separately, the API's share links (`/p/:id`, `/papers/:id`, `/courses/:id`) matched no app route and opened "not found" | Share prefixes map to `/post`, `/paper` and `/course`. On a cold start the path is pinned to the content's tab (`/(tabs)/(home)/paper/:id`): research and social screens → Home (research screens → the Research tab since §18), Learn and Practice screens → Learn, settings → Profile. Links that arrive while the app is running stay unpinned and open in the current tab, like any in-app push. Unknown URLs, unique routes (`/explore`, `/reel/:id`) and dev-client launch URLs pass through unchanged, and the handler never throws |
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
Research (a Home sub-tab until 5 Dec 2026, now its own tab: §18)
  1. Library: exactly one row, chosen by where the user is:
       a saved, unread paper      → "Up next" (ink banner) → Paper
       has read papers             → "This month: 2 explored · 1 studied" → Library
       new, no fields picked       → "Pick the fields you care about" → interests sheet → Roadmap
       new, fields picked          → "Start the <field> roadmap" → Roadmap
  2. Reading paths: Roadmaps (staff, one per field) · Trails (made by people)
  3. Papers: area chips (For you appears when interests exist), Trending/Newest, search → list

Paper
  meta · serif title · authors · metrics · Abstract page / PDF / Code
  Before you read  ●●○○○ 2 of 5 ready  → Learn first
  [Summary | Connections | Discussion · n]   (sticky)
     Summary: THE PAPER IN 11 PARTS · EN | বাং · View all
              the tree: 11 parts on branches of a trunk that grows down the page
                with the scroll, each unfolding in 3D (§20) · tap a part →
                that part in a window, 82% of the screen (✕, Previous / Next by name)
              Read all 11 parts → View all (every part, numbered, a number row to jump) · AI note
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
| **Each colour has one job, from the existing tokens.** Teal is actions, progress and "done". Amber (`highlight`, `highlightText`) is reward only: XP amounts, levels and aliases. One ink block per screen marks the next step. Green and red are right and wrong answers. An area's colour shows only as its name in `area.ink` and the 2 dp underline of the selected area | "Don't add too many colour variations". Amber now always means XP, so it reads at a glance | No area washes, course covers, faded glyphs or icon tiles in Learn any more (anti-patterns #04, #10, #12). Area colour stays strong in the feed, Explore tiles and Research. **Widened in §12 (4 Dec 2026):** an area's colour may also be its bare glyph beside a course, concept or filter row, never inside a tile |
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
| *(Superseded on 5 Dec 2026 by §17.)* **The palette is the owner's of 30 Nov 2026**: ink `#151820`, deep teal `#285763`, teal `#4CA0A3`, gold `#D2A452`, cream `#F1E0C5` (`tokens.ts`). Light: a light cream page (`#F8F0E2`), white surfaces, ink text, deep-teal actions, gold for XP (gold text `#7D5A1A` for contrast), cream tracks and washes, cream text on the ink Up next block. Dark: the ink page, cream text, the lighter teal as the accent, and a deep-teal Up next block | "The colour palette we're gonna use" | App-wide, since every screen reads the tokens. Red stays only for errors, likes and wrong answers. The area colours are unchanged; they stay the content's colour. `app.json`'s splash and icon background is `#151820`; the native splash updates with the next build |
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
| **The tab bar turns black on the reels feed** (the path is `/reels`): white for the active tab, 60% white for the rest, no top rule. A screen pushed in the Reels tab (a profile, comments) gets the normal bar. **The amber dot under the active tab is gone everywhere**: the active tab is the filled icon with a full-strength semibold label. Icons are 24 dp, and the profile avatar's ring no longer makes its box taller | "The white navbar breaks the immersive experience". Amber is XP and reward only (§8), so the dot broke that rule | Supersedes "labels, amber dot" in the §2 routing row. `highlight` no longer has a tab job. **Superseded in §18:** the reels feed is a page over the tabs, so the bar never shows on it and the black bar is gone |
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
| **Feed and Research tabs:** the 2 dp accent underline slides 260 ms to the selected tab. The selected label is bold in the text colour; the others are medium in tertiary. Each label reserves the width of its bold form (an invisible copy), so a switch never nudges its neighbours. A pane fades in over 200 ms when it is shown again, and both stay mounted, so each keeps its scroll | "Better contrast, slightly heavier active weight, a smooth sliding underline, no layout shift" | `SegmentedTabs` is shared, so the paper sections, Library, Learn, Explore and Profile tabs get the same slide. Reduced motion jumps instead of sliding. **Superseded in §18:** Home has no sub-tabs now; the shared `SegmentedTabs` keeps this behaviour everywhere else |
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

## 12. Learn redesign from the design review (4 Dec 2026)

The owner sent a design review of Learn in 17 parts, with screenshots. It covered the header and XP indicator, the course list, the Continue card, the course page, Concepts, the lesson page and its kinds, Previous and Next, the Practice dashboard, the quiz list, the quiz screen, History, the filter sheet, XP feedback, and one component system. As in §9 to §11, the standing rules won where a suggestion broke them: no icon tiles, only avatars are circles, one job per colour, no new colours, no pills. The table says what was done instead.

Files: `features/learn/kinds.tsx`, `journey.tsx`, `quiz.tsx`, `PracticeStats.tsx` and `LessonParts.tsx` (new); `rows.tsx`, `StudyPane.tsx`, `CourseScreen.tsx`, `LessonScreen.tsx`, `LessonVideo.tsx`, `PracticePane.tsx`, `PracticeSession.tsx`, `PracticeHistoryScreen.tsx`, `TopicScreen.tsx`, `AreaFilter.tsx`, `LearnScreen.tsx` and `Section.tsx`. Also `features/xp/LevelIndicator.tsx` and `AchievementToast.tsx` (new), `ProgressScreen.tsx`, and `xp/LevelMeter.tsx` (removed); `ui/ProgressBar.tsx`, `ui/useCountUp.ts` and `ui/SheetHandle.tsx` (new), `ui/Button.tsx`, `ui/BottomSheet.tsx`, `ui/ActionSheet.tsx` and `ui/icons.ts`; `features/social/CommentsSheet.tsx`; `api/xp.ts` and `api/learn.ts`; `app/_layout.tsx`; `theme/tokens.ts` and `theme/typography.ts`; `i18n/en.ts` and `i18n/bn.ts`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Shared pieces first (part 17).** `ui/ProgressBar` has rounded ends, is 6 dp by default, and animates from a `from` value with an ease-out. `ui/useCountUp` makes numbers count up. `ui/SheetHandle` is one grip for every sheet. `learn/kinds.tsx` gives each lesson kind one glyph and label (`LessonTypeIndicator`, `KindCounts`). `journey.tsx` holds `JourneyStep` and `MilestoneIndicator`; `quiz.tsx` holds `QuizOption`, `AnswerFeedback` and `QuestionProgress`; `PracticeStats.tsx` holds `AccuracyBar`; `LessonParts.tsx` holds `LessonHeader`, `EndMark` and `LessonNavigation` | "A unified component system" | `xp/LevelMeter.tsx` became `ui/ProgressBar.tsx`. It is now used by Progress, the toast, course rows, the Continue card and the lesson bar. Three type variants were added: `stat` (40 bold), `headline` (20 bold) and `lesson` (16/26) |
| **The header level indicator (part 3):** the level's emblem at 34 dp, then "Level 4" bold in gold text beside the total, with a 6 dp bar under both. The total counts up when it changes, and the emblem springs once when the level rises | "Stronger level type, a cohesive badge, a thicker bar, an animated increment" | `LevelIndicator.tsx`. It still opens Progress. Under reduced motion the number and the emblem change without moving |
| **Course rows (part 4).** Each course row has: <ul><li>its area's glyph: duotone, in `area.ink`, bare in a 28 dp column;</li><li>a serif title (`paperRow`) over the area name;</li><li>"12 lessons · up to 190 XP", with the XP in gold text;</li><li>once started, a bar with "7 of 12".</li></ul> A finished course shows a teal check and "Completed" instead of the bar. Rows have 16 dp above and below | "Course identities, a clear hierarchy, refined progress, completed courses distinguishable, more spacing; keep the list" | The review's identity tiles would break anti-pattern #10, so the identity is the bare glyph. §8's area-colour rule was widened to allow it. Outside courses show their site with an outward arrow and the XP for finishing |
| **The Continue card (part 5)** is on the ink block. It reads, top to bottom: <ul><li>"Continue learning · ML fundamentals" (13 semibold, no tracking);</li><li>the course title in serif (23);</li><li>the next lesson on its own line: its kind glyph, "Up next · Lesson 8 · 1 min", then the title in bold;</li><li>"7 of 12 lessons done" with "58%" over a bar;</li><li>a full-width cream "Resume lesson →" button (44 dp).</li></ul> A course not started yet shows its lessons and XP, and "Start the course" | "A prominent title, the upcoming lesson distinguished, a CTA, less letter spacing, progress readable at a glance" | It is still the screen's one ink block. The title opens the course; the button opens the lesson itself |
| **The course page is a journey (part 6).** A rail down the left joins a 24 dp marker per lesson: <ul><li>done: a teal square with a check;</li><li>current: an outlined square with a play mark, on a row washed in teal, with an arrow on the right;</li><li>upcoming: an outlined square.</li></ul> The rail is teal up to where you are and cream after it. Each row has the title (bold when current), the kind and length ("Video · 1 min"), and the step number in mono. **Halfway +20 XP** and **Finish +50 XP** are milestones on the rail: a small gold diamond, filled once reached, with a check. There are no separators between steps. The bottom bar shows the next lesson's kind and number over its title, beside Continue | "A learning journey; done, current and upcoming distinguishable; the current row highlighted; a milestone component; concise continue text with the lesson title separate; fewer separators" | The markers are rounded squares, not circles (§2); they work like checkboxes, so they are not decorative tiles. The head is a paper-style intro: area, serif title, description, "7 of 12 lessons done · up to 190 XP", and a bar. A finished course offers "Go through it again" |
| **Concepts (part 7)** use the same row as a course: the area glyph, the concept's name, the area, then glyph-and-number pairs for its lessons, instead of "2 videos, 1 interactive, 1 diagram". Screen readers hear the full sentence | "Concept icons, area colours, compact indicators instead of comma metadata, consistency with Courses" | `ConceptRow` in `rows.tsx` |
| **The lesson page (parts 8 and 9).** Every kind of lesson starts with one header: <ul><li>the concept in its area colour (it opens the topic), with the kind and length across from it;</li><li>the title in serif;</li><li>"Lesson 8 of 12", and "✓ Done" when it is.</li></ul> Body text is 16/26 (`lesson`) in the 640 dp measure, and ends with a quiet end mark: short rules either side of a book glyph. The content fades in over 200 ms. **Media:** <ul><li>pictures sit inside the margins at radius 12, with a hairline, at their own aspect, and never taller than 1.25 × their width;</li><li>videos stay full width;</li><li>the video's play, skip and replay controls are rounded squares, with the triangle nudged right 2 dp.</li></ul> | "Typography, metadata, course progression, margins, an end-of-content marker; a type icon with a label, a refined play control, media framing, a shared lesson header, transitions" | The round play button in the review became a rounded square (§2). Mark as done has a check glyph |
| **Previous and Next (part 10):** both 44 dp at the same radius. Next lesson is the primary and twice as wide; Previous is the quiet fill, disabled on lesson 1. Above them, "7 of 12 lessons done" with the share in teal, over a bar | "Standard heights, Next as the primary, a progress count" | Found in QA: the bar first showed the lesson's position (lesson 8 = 67%) while the Continue card said 58% done. The bar now shows lessons done, the same figure as the card. The header says which lesson this is, so the two lines don't repeat. On the last lesson, Next becomes "Finish course ✓" |
| **The Practice dashboard (part 11).** "Accuracy" heads it, with History across from it. Below: <ul><li>"63%" at 40 bold, beside "✓ 5 right" and "✗ 3 wrong";</li><li>a split bar, teal for right and red for wrong, 2 dp apart;</li><li>the streak (an amber fire, from 2 days), or else "8 answers so far";</li><li>the main action at 52 dp: "Practise 10 questions →".</li></ul> | "An accuracy visualization, right versus wrong, a better primary button" | The review's donut became a split bar. That keeps one shape for progress across the app, and avoids a circle. History moved from its own section into this head. `Button` gained `size="lg"` |
| **The quiz list (part 12):** an exam glyph in teal, the title, the concept on its own line, then "2 questions", plus "Best 2/2" on a concept's page | "A distinct identity, the topic separate from the count, History distinct" | Practice and the Topic screen share one `QuizRow`. History is a teal link in the stats head, not a row among the quizzes |
| **The quiz screen (part 13).** <ul><li>Segments across the top: right teal, wrong red, the current one ink.</li><li>The concept in mono, with "1/2" across from it; the question at 20 bold.</li><li>Options are white surfaces, at least 56 dp, at radius 12. Each has a lettered 30 dp square and a 2 dp outline in every state, so nothing shifts when the state changes.</li><li>A pick inks the outline and the square. On checking, the right answer turns teal on a teal wash with a check, a wrong pick turns red with a cross, and the rest step back. The square bounces once on a pick and once on the reveal.</li><li>The verdict rises into the footer above the button: "Right" or "Not quite" with its icon, the XP in gold, the answer when it wasn't yours, and "Why".</li><li>Submit is disabled until there is a pick.</li></ul> | "Question type, option surfaces, letter indicators, state colours, button states, progression, integrated feedback, consistent borders and radii" | Feedback stays in the footer, so the options don't move. A long explanation scrolls inside the footer, which takes at most 36% of the screen |
| **Disabled buttons** are a cream fill with tertiary text, instead of the button at 45% opacity. A loading button keeps its colours | Part 13's button states: a faded teal button reads as a broken one | Every `Button` |
| **History (part 14).** Each day is a bold head with that day's score ("3 of 5 right"). A day still loading more answers shows no score yet, so the number never understates it. Each answer shows: <ul><li>a 24 dp filled check or cross;</li><li>the question;</li><li>"Your answer: X" in the answer's colour;</li><li>the concept in tertiary.</li></ul> A day's answers share one surface, with dividers that start at the text | "Larger marks, right and wrong distinct, stronger date headers, daily summaries, fewer lines" | |
| **The filter sheet (part 15).** <ul><li>Each area has its glyph in its colour; All areas has a grid.</li><li>The selected row has a teal wash, bold text and a teal check.</li><li>Rows are 56 dp, and dividers start at the text.</li><li>The scrim is lighter: 34% ink in light, 52% in dark.</li><li>Every sheet (the filter, action sheets, comments) uses one handle: 36 × 4, radius 2, tertiary at 40%.</li></ul> | "Selection indicators, a lighter scrim, selected-row emphasis, a consistent handle, lighter borders, area indicators" | The review's radio circles became the check with a wash (§2). The lighter scrim applies to every sheet and dialog that uses `scrim` |
| **XP feedback (part 16).** XP from a lesson or a course shows as an achievement card under the header, never over a lesson's bottom controls. The card has: <ul><li>the level's emblem;</li><li>"+10 XP" counting up in gold;</li><li>what paid it: "Lesson done", "Halfway through the course" or "Course complete";</li><li>the bar to the next level, filling from where it was, with "290 XP to level 6".</li></ul> It leaves after 3.6 s, or on a tap, and screen readers hear it. A level-up still opens the celebration instead. Quiz answers keep their XP inside the session | "Animated increments and bars, a badge animation on level-up, a milestone component, restrained celebration, notifications that never cover lesson controls" | The plain "+10 XP" toast was removed. `useSaveProgress` works out the reason from the course before and after the step. Found in QA: on a lesson opened straight from a link, nothing had loaded the level ladder yet, so the card came without its bar. `onXpGain` now fetches the ladder first in that case; the ladder is kept between launches, so this happens once |
| **Copy:** new keys for the lesson count ("Lesson 8 of 12", "7 of 12 lessons done", "Up next · Lesson 8", "Resume lesson", "Next lesson"), the dashboard ("5 right", "3 wrong", "8 answers so far"), History ("3 of 5 right", "Your answer: X") and the XP reasons, in English and Bangla | No em dashes, plain verbs | Nine keys that are no longer used were removed (`xp.gainedToNext`, `learn.progress`, `learn.nextStep`, `learn.next`, `learn.continueStep`, `practice.answer`, `practice.accuracyLine`, `practice.accuracyLineOne`, `practice.historyLink`) |

QA: the web build at 412 × 892 (2×), through the CDP script from §9, against the running dev servers (API 3000, web 8081). The script gained a step that taps the n-th element matching a selector, used to pick quiz options. Checked in light:

- Learn: Courses (top and scrolled), Concepts, Practice, and the filter sheet with an area chosen.
- The course page: top, the current step, the milestones, and the end.
- Lessons inside a course: a note, a video and a diagram. A note outside a course: before marking, and the toast after.
- A quiz answered right, then wrong, then to Results. Practice history.

Learn, Practice, Concepts, the filter sheet, the course page, a quiz, a lesson and History were also checked in dark. Learn, Practice, the course page and a lesson were checked in Bangla. There were no console errors.

QA wrote ordinary dev data to the admin account: quiz answers, two notes marked done ("Random forests, in short" and "Naive Bayes, in short"), and a level-up to 5. `pnpm db:reset` clears it. Mobile typecheck, `expo lint` and `expo export --platform android` pass.

**Still to check on a phone:** the emblem's spring and the count-up at 60 fps, the option bounce with a real finger, and the toast under the status bar on a notched Android phone.

## 13. Practice as a learning loop, from the Practice UX review (4 Dec 2026)

The owner sent *Doshomik Practice UX Review* (a PDF in 20 parts plus a section on solid borders and "raised paper" surfaces). Its point: Practice should feel like learning, not a quiz app. Phases 1 and 2 of its roadmap are done here. Phase 3 (weak concepts, spaced revision) is deferred, as the review itself plans. As in §9 to §12, the standing rules won where a suggestion broke them, and the table says what was done instead. The backend side (new practice modes, concepts, filters and fields) is in `docs/prototype-2-implementation-notes.md` §2.15.

Files: `ui/Raised.tsx` and `features/learn/PracticeResults.tsx` (new); `features/learn/PracticePane.tsx`, `PracticeSession.tsx`, `PracticeStats.tsx`, `PracticeHistoryScreen.tsx`, `quiz.tsx`, `rows.tsx`, `LearnScreen.tsx`, `LessonScreen.tsx`, `CourseScreen.tsx` and `TopicScreen.tsx`; `features/xp/LevelUpCelebration.tsx` and `AchievementToast.tsx`; `features/explore/ExploreScreen.tsx` (one icon); `api/learn.ts`, `api/types.ts`, `api/query.ts` and `api/xp.ts`; `shell/nav.ts` and `shell/BrandTabBar.tsx`; the `practice/session` route; `ui/ActionSheet.tsx` and `ui/icons.ts`; `theme/typography.ts`; `i18n/en.ts` and `i18n/bn.ts`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Raised paper (the extra section).** `ui/Raised.tsx`: a 1.5 dp border and a 3 dp bottom edge, in the `border` token unless a state colours it, at radius 12. `RaisedTap` drops the edge to 1 dp and moves the face 2 dp down when pressed, so it reads as pushed in while its footprint stays put. Used on: the ways-to-practise panel, the performance panel, the topic quiz panel, answer options, the short answer box, and the results panels | "Solid borders and a subtle 3D raised surface on practice cards, quiz cards, options, performance panels and primary controls; pressed reduces the offset; tokens in dark; no neumorphism, gloss or new colours" | No shadows anywhere. **Primary buttons stay flat:** there is no darker token under teal for an edge, and a new colour is not allowed. History rows and other plain lists stay flat too, so the raised surfaces mean "this is a thing to act on" |
| **An action-first dashboard (parts 1, 2, 4 and 13).** Top to bottom: <ul><li>the **Practice area** row: "Practice area", the area's glyph and name (or All areas), and "Change ⌄"; the whole row opens the area sheet. With an area chosen, a ✕ beside it goes back to all areas;</li><li>**Quick practice**, the screen's one ink block: "10 questions from all areas, mixed" (or from the area) and a cream "Start practice →";</li><li>**Strengthen your knowledge**, one raised panel of three rows: Recently studied, Review mistakes, Practise a concept;</li><li>**Your performance**, one raised panel;</li><li>**Topic quizzes**, one raised panel.</li></ul> | "A learning experience, not a quiz app: action first, performance second" | Replaces the old "Questions from all areas" bar with its funnel button. **The Random button is gone:** all areas *is* the random mix, and the ✕ reaches it in one tap. The area stays when switching between Study and Practice |
| **Practice modes (part 3).** Each mode is a row with a bare teal glyph, a title and a line that says what's in it: <ul><li>Recently studied: "6 questions from Residual connections and Gradient descent" (concepts from lessons and course steps in the last 14 days);</li><li>Review mistakes: "8 questions to review" (questions whose latest answer was wrong, until you get them right);</li><li>Practise a concept: opens a sheet of the concepts that have questions, each with "2 questions · 3 of 7 right" or "not practised yet".</li></ul> An empty mode stays in place, greyed, and says why ("Nothing to review right now.") | "Four practice modes as cards" | **Four mode cards became rows in one panel:** a grid of icon-heading-text cards is the generic feature grid of anti-patterns #10 and #12. Quick practice is the hero, so it isn't repeated as a row. Course practice (`course=`) is reached from a finished course, not from here |
| **Performance (part 13).** "Your performance" with History across from it. "47%" with "Accuracy, all time" and "from 43 answers", a teal bar, then "This week: 19 of 42 right (45%)", and the streak from 2 days. Before any answer: "Your accuracy shows here after your first answers. Start with a quick practice above." | "Distinguish accuracy, XP and streak; recent against lifetime; show the sample size; XP secondary" | **The 3-tile metric row became one panel.** XP is not on Practice at all (it is in the Learn header and on Progress), so the three numbers never blur. The bar is teal on cream: the red-and-teal split bar from §12 read as a scold, against part 9 |
| **Topic quiz rows (part 5).** Each row: its concept's area glyph (the same mark as the concept's own row), the title, the concept, then "2 questions · ✓ Best 2/2" or "Not attempted". On the right, the action in teal: "Start" or "Retake" | "Attempted against not attempted, best score shown consistently, concept icons instead of the A+, completed distinguishable, compact" | The best run comes with the list now (`my_best` on `/quizzes`), so the concept page no longer fetches each quiz. The A+ exam glyph is also gone from every practice button (lesson, course, concept page, Explore): they use a target |
| **The question screen (parts 6 and 16).** <ul><li>The tab bar is hidden for the whole session: it is a focused task with its own ✕ and a footer button. The footer takes the bottom inset instead;</li><li>the concept in its area colour with its glyph, replacing the uppercase mono label;</li><li>the question at 22/29 bold (a new `question` type variant);</li><li>an instruction: "Choose one answer.", "Type a short answer, then submit." or "Type a number, then submit.";</li><li>each question fades in over 180 ms;</li><li>the content keeps to the 640 dp measure;</li><li>the footer holds only the next step: Submit, then Next question or See results, at 52 dp.</li></ul> | "Bigger question, instructions, progress context, adaptive spacing, the action anchored at the bottom, keyboard-aware, 150 to 220 ms question transitions" | The screen sits in a keyboard-avoiding view, so the footer rides above the keyboard. A layout-matching skeleton shows while it loads: the segments, the concept, two question lines, four option shapes |
| **The short answer (parts 6 and 16):** labelled "Your answer", in a raised box 60 dp tall at 18 sp. Return submits. A number answer (`answer_format: number` from the API) opens the decimal pad on Android, and the numbers-and-punctuation keyboard on iOS, where the decimal pad has no minus key. After checking, the box takes the answer's colour on its edge | "A substantial input, a numeric keyboard, keyboard-aware" | The API also grades `3,5` as `3.5`, since a number keyboard can type either separator (§2.15 in the Prototype 2 notes) |
| **Option states (part 7).** <ul><li>Picked: a teal outline and a teal letter on a teal wash, on a white face. That is all, so a pick never looks like a verdict;</li><li>right: the teal wash, a filled teal square with a check, and "Correct answer" under the label;</li><li>a wrong pick: a red outline, a red square with ✕, and "Your answer";</li><li>the rest: a lighter edge with secondary text, still readable.</li></ul> Labels are 15/23 and wrap with the letter on their first line. Each option dips when pressed | "Selected uses teal, not black; selection never looks like correctness; press feedback; multiline alignment; don't over-fade" | Icons and words carry the state as well as colour (part 16) |
| **Feedback as a teaching moment (part 8).** The verdict opens under the options, connected to the question, and the screen scrolls to it. <ul><li>Right: a teal wash, "Correct" with a check, and the XP in gold;</li><li>not quite: a plain raised surface with a lightbulb and "Not quite", then "Correct answer" and the answer on its own line;</li><li>"Why this is correct" at 15/23;</li><li>"Revisit <concept> →", to the concept page.</li></ul> It rises in over 220 ms | "A contextual surface, the answer separate from the explanation, a readable Why, an animated reveal, a revisit link, a constructive tone" | **No red wash, no red flash:** the wrong option already says it in red, and a red block would punish (parts 9 and 16). The old footer verdict, capped at 36% of the screen, is gone, so long explanations scroll with the page |
| **Progress that doesn't punish (part 9).** One segment per question. Answered ones fill teal from the left over 260 ms, right or wrong, because finishing is the progress. The current one is ink and the rest cream. Under it: "Question 3 of 10", and once you've answered, "✓ 2 right · 1 to review" in secondary text | "Completion-first segments; correctness separate and quiet" | The red segments from §12 are gone |
| **Submit (part 16):** a spinner while checking; a second tap, or Return, while the first is being checked does nothing. Finishing a quiz run is guarded the same way | "Submit loading and duplicate protection" | |
| **Leaving (part 16).** "Leave this session?", with "Keep going" instead of Cancel. The body says what happens: <ul><li>a set: "Your answers so far are saved and count in your stats. This set can't be resumed, but you can start a new one any time.";</li><li>a quiz: "Your answers so far are saved, but this quiz run won't be scored. You can retake the quiz any time."</li></ul> | "Leave copy says whether the session can be resumed" | `confirm()` gained `cancelLabel` |
| **Results (part 10).** "Session complete", then the score counting up ("3 / 10"), "3 right · 7 to review" and a teal bar. A heading and a line that fit the score: <ul><li>under 50%: "A tough set";</li><li>50 to 79%: "Good progress";</li><li>80 to 99%: "Strong session";</li><li>100%: "Every answer right".</li></ul> Then the XP earned in gold beside the level emblem, with the level bar filling from where the session began; **Worth revisiting**, the concepts behind the missed questions, most missed first; and **All answers (10)**, folded until opened, each with your answer and, if missed, the correct one. The footer: Review mistakes (a session of exactly the missed questions) and Done, or, with none missed, Practise again and Done | "Session complete; adaptive by performance; suggested revision topics from missed questions; Review mistakes, View all answers, Done" | The lines are honest rather than gushing (no "Amazing!"). Review mistakes replaces the results screen, so Back doesn't return to a finished session. A quiz's score is still the server's |
| **History as a revision resource (part 11).** All, Incorrect and Correct on a segmented control. The day grouping stays, with the day's score in All only. Tapping an answer opens it: the correct answer, "Why this is correct", and two buttons, **Review concept** and **Try again** (a session of that one question). Each filter has its own empty state | "Filters; expandable details; Review concept and Try again; keep the day grouping" | Uses the new `result=right/wrong` filter and the `correct_answer` and `explanation` fields on `/me/practice/history` |
| **Learn and Practice as one loop (part 12).** <ul><li>A finished lesson (outside a course) offers "Practise this concept" under ✓ Done;</li><li>a finished course offers "Practise this course" beside "Go through again";</li><li>feedback links back to the concept;</li><li>results point to the concepts worth revisiting.</li></ul> These offers only appear when the concept has questions; the concept page now hides its practice button otherwise (it used to open an empty session) | "Connect Learn and Practice in a loop" | Which concepts have questions comes from `/practice/topics`, cached once for all three screens. Recently studied on Practice closes the loop the other way |
| **Level-up during a session (part 14).** While a session runs, a level reached shows as the small achievement notice under the header ("+5 XP · Level 6 reached"), and the celebration waits for the results (or for leaving). The celebration's badge now enters from small and slightly turned, on a spring, and its button reads "Continue learning" | "A badge entrance animation; don't interrupt mid-session" | `holdLevelUps()` in `api/xp.ts` counts holds, so a session replacing another keeps its own. Releasing it clears the notice the celebration replaces |
| **Empty, error and new-user states (part 15)** say what happened, why, and what to do: <ul><li>no mistakes: "Nothing to review", with Quick practice;</li><li>nothing recent: "Finish a lesson or a course step, and the questions on its concepts show up here for 14 days.", with Quick practice;</li><li>no questions for a concept or area: with "Practise all areas";</li><li>an empty History filter: its own title and line;</li><li>no quizzes in an area: "Quick practice still draws questions from it."</li></ul> Errors keep the shared error state with Retry | "Say what happened, why and what to do next, with an action" | |
| **Details (part 16):** <ul><li>targets are 44 dp or more: the area row is 60 dp, mode rows 68, options 58, the footer buttons 52, and the ✕ 44;</li><li>uppercase mono metadata is gone from Practice; labels are sentence case at 12 to 13 semibold;</li><li>dark mode uses the same tokens, with edges in the dark `border`;</li><li>motion stays at 180 to 260 ms, and reduced motion skips the segment fill, the count-up and the badge spring</li></ul> | | |
| **Terminology (part 19):** Quick practice, Recently studied, Review mistakes, Practise a concept, Topic quizzes, Your performance, Session complete, Worth revisiting, Correct answer, Your answer, Why this is correct. "Practise" is the verb and "practice" the noun (British spelling, as elsewhere) | One name per thing, the same in every place it appears | Bangla has every new key. 18 keys that are no longer used were removed (`practice.fromAll`, `fromArea`, `random`, `startSet`, `quizzes`, `why`, `empty`, `leaveBody`, `sessionXp`, `yourAnswers`, `correctN`, `wrongN`, `answered`, `answeredOne`, `answerLabel`, `theAnswer`, `yourWrongPick`, `noQuizzes`) |
| **Phase 3, deferred:** weak-concept detection, spaced revision of mistakes, grading number answers by value (`.5` for `0.5`), and counting watched reels as "studied" | The review's own roadmap puts these after Phases 1 and 2 | Review mistakes is the seed of spaced revision: it already brings a question back until it is answered right |

QA: the web build at 412 × 892 (2×) with the CDP script from §9, against the running dev servers. Checked in light:

- the dashboard (top and scrolled), the concept sheet, an area chosen with the ✕, and a new account (learner1);
- a full 10-question Quick practice: a pick, a wrong answer, a right answer, a number short answer, the tally, and Results with Worth revisiting and All answers opened;
- Review mistakes, a concept session, and a perfect result (answers patched right in the browser);
- History with Incorrect open on an answer, and Correct;
- the leave sheet, a failed load, and the empty Recently studied;
- a level-up mid-session (the answer response patched in the browser): the notice during the session, the celebration at Results;
- a finished course's bar, a finished lesson (patched as done), and the concept page.

In dark: the dashboard, Review mistakes, feedback, History and a perfect result. In Bangla: the dashboard and a question. There were no console errors.

QA wrote ordinary dev data to the admin account: more practice answers (a few practice sets and one Review mistakes session). `pnpm db:reset` clears it. Mobile typecheck, `expo lint` and `expo export --platform android` pass. The API suite passes 92 of 92 (it needs `TEST_DATABASE_URL` pointing at the project's cluster on 55433; `test/env.ts` does not read `.env`).

**Still to check on a phone:** the pressed dip on options with a real finger, the number keyboard on iOS and Android, the footer above the keyboard on a short answer, and the session without a tab bar on a phone with gesture navigation.

## 14. Explore redesign, in the Practice review's language (5 Dec 2026)

The owner asked for Explore to get the same kind of evolution as Practice in §13. There was no separate review, so the Practice review's principles were applied: raised paper for things to act on, an action-first order, bare area glyphs instead of icon tiles, readable metadata, states that say what to do, loading shapes that match the layout, one style of section head, and links into Learn and Practice. The same standing rules apply. The backend side (areas on search results, prefix matching) is in `docs/prototype-2-implementation-notes.md` §2.16.

Files: `features/explore/Discover.tsx`, `SearchHome.tsx`, `SearchResults.tsx` and `parts.tsx` (new); `features/explore/ExploreScreen.tsx` (now only the search bar and the switch between the four states); `features/research/PaperRow.tsx` (`raised`); `app/(tabs)/(home)/index.tsx`; `shell/nav.ts` (`go.research`); `lib/prefs.ts` (`forgetSearch`); `api/types.ts`; `i18n/en.ts` and `i18n/bn.ts`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **One section head** (`ExploreHead`): the title at the `title` size, bold, sentence case, with at most one action across from it ("See all", "Clear"). More room above than below, so a head belongs to what follows | The mono uppercase labels and icon-plus-title heads were two styles on one screen, and a column of icon-heading blocks is one of the banned patterns | Used for every section on Discover, search and results |
| **Discover, top to bottom:** <ul><li>the area chips, continuing the search band;</li><li>with an area chosen, its spotlight: "Learning area" in the area's colour, the name, what it is, "14 concepts · 6 courses", then **Roadmap** and **Practise this area** as raised buttons;</li><li>**Concepts to explore**: eight raised cards, a different eight each day (in the area, or across all), each with its area, the name, the summary and where a tap goes: "Practise it" when the concept has questions, else "Open concept";</li><li>**Trending in research**: raised paper cards on a rail, "See all" to Home's Research pane;</li><li>**From the community**: the mosaic.</li></ul> | Action first: the area's own ways in, then concepts (the core of Learn and Practice), then papers, then posts | The daily pick is a shuffle seeded by the date (`pickForDay`), so the rail changes daily without jumping on every visit. "See all" on papers switches Home to Research (`go.research`); Home now mounts the Research pane when it is opened that way (since §18, `go.research` opens the Research tab). **The course panel ("Learn something new") was built and then removed at the owner's request on 5 Dec:** courses live in Learn. The spotlight still counts the area's courses, as a measure of how much there is |
| **Each Discover section loads, fails and empties on its own.** Loading: raised card shapes at the cards' size on the rails, the grid's own shape for the mosaic. A failed section says "This section did not load." with Retry, in place. An empty section is left out | Before, a section that was loading or had failed simply wasn't there, and the page shifted when it arrived | The mosaic's empty state now has a title and a way on: "No posts yet", and in an area, "Show all areas" |
| **Search is a mode.** Tapping the box enters it, and a teal **Cancel** beside the box leaves it (on Android the back button does too). The ✕ inside the box only clears the text and keeps focus. Scrolling dismisses the keyboard but stays in search | Before, blurring the box dropped you back to Discover, so the keyboard and the page fought each other | Four states under the box: Discover, the search page, suggestions, results |
| **The search page (focused, nothing typed)** is never blank: <ul><li>**Recent searches**, each removable with its own ✕, or all with Clear;</li><li>**Browse by area**: one raised panel of the areas, each with its glyph in its colour, the name and one line on what it is; a tap leaves search and opens that area on Discover;</li><li>**Try a concept**: five concepts (a different five each day), each with its area under it in the area's colour.</li></ul> | A new user with no recent searches got an empty white page | Area descriptions come from the data and are in English in both languages until `fields` gets a Bangla description |
| **Suggestions while typing**: each row has its area's glyph in the area's colour (a person gets the person glyph), the typed part of the name in bold, and the kind on the right ("Concept", "Paper", "Course", "Person"). The last row is "Search for “atten”" in teal | Kinds were only told apart by a grey icon before. The last row gives a way to search for exactly what was typed without the keyboard's search key | The API now matches a half-typed last word as a prefix (§2.16 in the Prototype 2 notes), so results find what the suggestions showed |
| **Results**: the five tabs stay. Top shows the compact kinds first, so one screen shows the range: concepts (3), papers (2, the cards are tall), people, courses, lessons (3 each), then posts (6). "See all" opens a kind's tab when there are more. Concepts, people, courses and lessons are rows in one raised panel each; papers are raised cards; posts are the grid | Raised panels as on Practice; the order is about what fits on the first screen | **The icon tiles are gone** (a glyph on the accent wash for every topic and course). Concepts and courses use the bare area glyph from Learn's rows, with the area's name in its colour, a two-line summary and, for an outside course, its site. Course titles are serif, as everywhere. "Topics" is now "Concepts", as in Learn and Practice |
| **Nothing found**: "Nothing found for “zzqxv”", then "Check the spelling, try a shorter or broader word, or browse an area instead." and **Browse areas**, which goes back to the search page with the areas | An empty result said what was wrong but gave nothing to do | Loading results shows a head and a raised panel of row shapes |
| **Placeholder**: "Search concepts, papers, people" | Concepts are what Explore leads with now | Bangla has every new key. Removed: `explore.empty`, `explore.noResults`, `explore.learnSomething` |

QA: the web build at 412 × 892 (2×) with the CDP script from §9, against the running dev servers. Checked in light: Discover (top and scrolled, without the course panel after its removal), an area chosen (Transformers), the search page fresh and with recent searches, suggestions for "atten", results for "atten" and "learning" (Top scrolled through, and the Learn tab), nothing found and Browse areas, and Trending with its request failing (the section's Retry). In dark: Discover and results. In Bangla: an area chosen (LLMs) and the search page. There were no console errors after the back-button handler was limited to Android.

Mobile typecheck, `expo lint` and `expo export --platform android` pass. The API suite passes 93 of 93.

**Still to check on a phone:** Cancel and the Android back button leaving search, the keyboard dismissing on scroll over suggestions and results, and the pressed dip on the concept cards and spotlight buttons.

## 15. Practice off the Learn tab, course exams and concept exams (5 Dec 2026)

The owner sent a design for the top of Learn on 5 Dec 2026. It has two tiles: an ink "Continue learning" tile with the course, a yellow bar and "40% complete", and a yellow "Practice" tile with a target in a darker square and a round dark arrow. With it came these requests:

- Practice stops being a tab of Learn and is reached from that tile, in yellow.
- Practice gets more sophisticated and premium.
- Every course has an exam and a practice, both offered on the course page.
- The course exam is reachable from the course and from Practice.
- Practice also offers concept-wise exams.
- All of it is structured properly.

The backend side (course exams, pass marks, time limits, the 40 XP rule, the seeded exams) is in `docs/prototype-2-implementation-notes.md` §2.17.

Files:

- New: `features/learn/LearnHero.tsx`, `PracticeScreen.tsx`, `ExamScreen.tsx`, `exam.tsx` and the `exam/[id]` route.
- Deleted: `PracticePane.tsx` and `PracticeStats.tsx` (`PracticeScreen.tsx` replaces both).
- Changed in `features/learn`: `LearnScreen.tsx`, `StudyPane.tsx`, `CourseScreen.tsx` (the exam stop and the bottom bar), `PracticeSession.tsx`, `PracticeResults.tsx`, `quiz.tsx`, `rows.tsx` (`ExamRow` replaces `QuizRow`) and `TopicScreen.tsx`.
- Changed elsewhere: `features/research/LearnFirstScreen.tsx`; `api/learn.ts`, `api/types.ts` and `api/query.ts`; `shell/nav.ts` (`go.exam`); `theme/tokens.ts`; `ui/Button.tsx` and `ui/icons.ts`; the `practice` route; `i18n/en.ts` and `bn.ts`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **The structure.** <ul><li>Learn is for studying. Its two tiles lead to the next lesson and to Practice.</li><li>Practice is its own page (`/practice`): Quick practice, then Strengthen, course exams and concept exams.</li><li>Every exam has its own page (`/exam/[id]`), reached from Practice, from the course page (the rail's last stop and the bottom bar), from a concept's page and from a paper's "Learn first" links. Its Start opens the run; the run ends on the results.</li></ul> | One place for each job: study on Learn, test yourself on Practice. An exam page in front of every run, so nobody starts a timed run by accident | Nothing opens a run of an exam directly any more: list rows, the course page and paper links all go to the exam page first |
| **Practice owns yellow** (`practice` #F6B829 light and #EDB23E dark, with `onPractice` ink, `practiceDeep`, `practiceWash` and `practiceText`). It is used for the Practice tile, the Practice page's header and band, the exam page's lead block, exam markers, and the main action of every practice or exam screen (`Button kind="practice"`, yellow with ink text) | The owner's instruction. One job per colour: yellow means practice and exams; teal stays progress, done and passed; gold stays XP | **The one exception is the owner's own:** the bar on the Continue tile is yellow, though it shows course progress. Everywhere else, course progress stays teal |
| **The Learn tiles** (`LearnHero`). <ul><li>Continue: a play glyph and "Continue learning" in light teal, the course title in bold sans, the yellow bar and "N% complete". A tap opens the next lesson.</li><li>A course not yet started reads "Start with" and gives its lesson count instead of a bar.</li><li>Practice: the target in a `practiceDeep` square, the round ink arrow, then "Practice" and "Exams and topic MCQs". A tap opens Practice.</li></ul> Both tiles are the same height and shrink slightly (to 97%) when pressed. With no course to continue, Practice fills the row; an ink placeholder holds Continue's place while your courses load | The owner's design | **The glyph square and the round button are the owner's exceptions** to the rules against icon tiles and pills, and appear only on these two tiles. The tiles ignore the area filter: they sit above it and are about you, not the list. They replace the old ink Continue card, with its "Up next" line and Resume button |
| **One scroll on Learn with sticky tabs.** The Study and Practice segment is gone. Learn scrolls as one list: the tiles first, then the Courses, External free and Concepts bar (with the area filter and its note), which sticks under the header | The tiles scroll away and the tabs stay in reach | `StudyPane` is now only the list. Pulling to refresh reloads the courses, your courses and the concepts |
| **The Practice page.** <ul><li>The header and a band under it are one yellow block, with rounded lower corners (18 dp). On the band: "Practice area: All areas ⌄" (a ✕ appears while an area is chosen), "Quick practice" at display size, three figures with ink hairlines between them (accuracy, day streak, right this week) and an ink "Start practice →".</li><li>Strengthen your knowledge: the three mode rows from §13, with glyphs in `practiceText`.</li><li>Course exams: every one, with a line saying passing earns +40 XP.</li><li>Concept exams: the first five, then "Show all", then "More" while there are further pages.</li></ul> History is now the clock icon in the header | "Sophisticated, premium": one bold yellow lead with the numbers that matter, then lists of things to do. The performance panel from §13 is gone; its numbers are on the band, and the sample size ("from 43 answers") is in their screen-reader label | The area filter applies to every list on the page. Before the first answer, the band says "Your accuracy and streak appear here after your first answers." in place of the figures |
| **Exam rows** (`ExamRow`, on Practice and a concept's page). Each row has: <ul><li>the area glyph;</li><li>the course's title in serif, or the concept exam's own title;</li><li>the facts, "10 questions · 10 min · Pass 70%";</li><li>your record: "✓ Passed · 9/10", "Best 6/10 · not passed yet" or "Not taken yet". Before a first try at a course exam it shows "+40 XP for passing" in gold instead.</li></ul> "Take" or "Retake" is on the right in `practiceText` | The same shape as the course and concept rows, so Learn and Practice read as one family | "Topic quizzes" are now "Concept exams" everywhere, including the concept page's heading |
| **The exam page** (`ExamScreen`). <ul><li>A yellow lead: "Course exam" or "Concept exam", the title in serif, and three figures (questions, time limit, pass mark).</li><li>Your best: the score with "Passed" or "Not passed" and the date, then a score bar with an ink tick at the pass mark. Before a first try, what passing pays.</li><li>How it works: four plain sentences (checked at the end, the clock, the pass mark, answers are final).</li><li>Your attempts: the last ten, each with its date, score and verdict.</li><li>A link back to the course or the concept.</li></ul> The footer has "Start the exam" or "Retake the exam" | The rules are read before the clock starts, and you can see how near you came last time | The tick shows the pass mark on every score bar (exam page and results) |
| **The course page.** <ul><li>The exam is the rail's last stop, under Finish: a yellow-edged square with the exam glyph, filled with a check once passed. Once the course is done and the exam not yet passed, the row is washed pale yellow, as the current step is washed teal.</li><li>The bottom bar of a finished course shows "Take the exam" (or "Retake") with "Practise" beside it. Once the exam is passed, it shows "Practise this course" with "Retake".</li></ul> | "On the course, you can have the option to take the exam or take the practice" | **The exam isn't locked until the course is finished:** the owner wants it reachable from Practice, and a learner who already knows the material can test out. It is simply not highlighted until then |
| **The exam run** (`PracticeSession` with `quiz`). <ul><li>Each answer is saved as you go, but right or wrong waits for the results. A pick is only outlined, and one footer button does "Next question" or "Finish the exam".</li><li>A timed exam shows a countdown (mm:ss) in the header, in `practiceText`, turning red in the last minute. It counts from when the run started on the device and finishes the run at zero.</li><li>The server refuses answers sent more than 15 s after the deadline (`409 QUIZ_TIME_UP`); the app finishes the run when it gets that, without showing an error.</li><li>Leaving asks "Leave the exam?": the attempt ends and doesn't count.</li><li>No haptics for right or wrong during an exam.</li><li>If the run fails to start, Retry starts it with its clock. If finishing fails, the footer button becomes "Finish the exam" again and retries.</li></ul> | An exam tests what you know; feedback after each answer would turn it into practice | Practice sessions are unchanged: they still give feedback, and haptics, after every answer. The last three points came from `/code-review` |
| **Options are shuffled for every session** (`shuffleOptions` in `quiz.tsx`). The order is fixed for the session, using the session and the question's id, and changes the next time | Found in QA: the seeded questions put the right answer first, so always picking A passed every exam | This applies to practice sessions too. The server checks the answer's text, so no API change was needed. Shuffling the question order per run is still deferred (backend §2.17) |
| **Exam results.** <ul><li>"Exam complete", the score, and the score bar with the pass tick.</li><li>"You passed" with a teal check, or "Not passed this time", then "You got 20% right; the pass mark is 70%." and what to do next.</li><li>Every answer is open, with the explanation under each miss.</li></ul> The footer: <ul><li>"Review mistakes" when there are misses;</li><li>"Retake the exam" when you fell short with nothing to review (the clock ran out first);</li><li>only "Done" after a pass.</li></ul> | Nothing was explained during the run, so the results do the teaching | Worth revisiting and the level line are the same as in §13 |
| **Terminology:** Course exam, Concept exam, Take or Retake, Pass 70%, Your best, How it works, Your attempts, Exam complete. "Practise" is still the verb | One name per thing, the same in every place | Bangla has every new key. 21 keys that are no longer used were removed: `learn.practice`, `quizzes`, `study`, `startCourse`, `upNextLesson`, `resume`; `practice.statsNone`, `streakDays`, `best`, `accuracy`, `leaveQuiz`, `performance`, `thisWeek`, `thisWeekNone`, `change`, `topicQuizzes`, `noQuizzesArea`, `noQuizzesYet`, `retake`, `startQuiz`, `notAttempted` |
| **Deferred** | | <ul><li>A live line on the Practice tile (such as "8 to review").</li><li>Exam runs on the History screen (History lists answers; each exam's runs are on its page).</li><li>The admin dashboard's exam screens (the API is ready).</li><li>Certificates and attempt cooldowns (backend §2.17).</li></ul> |

QA: the web build at 390 × 844 (2×) in headless Chrome over CDP, against the running dev servers (the script rewrites the bundle's LAN API address to localhost). Checked in light:

- Learn at the top and scrolled (the tabs sticking);
- Practice at the top, the course exams, and the concept exams with Show all;
- an exam page not yet taken, and one with a best run short of the pass mark;
- a finished course's rail with the exam stop and the bottom bar;
- a full timed course exam: the countdown, picks with no verdicts, and the finish. It passed 10/10, which led to the option shuffle, paid +40 XP and triggered the level-up celebration;
- a second exam failed at 2/10: the verdict, Worth revisiting, and the answers with explanations.

`/code-review` on the change also found: haptics gave exam answers away, a retried start lost the clock, a failed finish left the run stuck, an exam with only draft questions was a dead end, and the seed overwrote staff's exams. All five are fixed. The review also noted that exams aren't proctored, and that a run doesn't keep its pass mark. Both are recorded as decisions in backend §2.17.

There were no console errors. **Not checked in the browser:** dark theme (the app keeps its own theme setting) and Bangla.

QA wrote ordinary dev data to the dev account: two exam runs (one passed, which paid the exam's 40 XP). `pnpm db:reset` clears it. Mobile typecheck and `expo lint` pass.

**Still to check on a phone:** the tiles' press with a real finger, the sticky tabs on Android, the countdown after the app comes back from the background, the status bar on the yellow header in the dark theme, and the dark theme and Bangla on all the new screens.

**Follow-up (5 Dec 2026): the concept exams list is off the Practice page.** The owner found it redundant: "Practise one concept" in Strengthen already lists every concept to pick from. Practice now ends with the course exams. Concept exams themselves stay, reached from each concept's page (`TopicScreen`) and from a paper's "Learn first" links; the API is unchanged. `ExamSection` became `CourseExams` (all rows, no "Show all" or "More", since course exams are few), and the now-unused `exam.conceptExamsHint` and `exam.showAll` keys were removed from `en.ts` and `bn.ts`. The Learn tile's "Exams and topic MCQs" line still holds: course exams are on Practice. Mobile typecheck and `expo lint` pass; not yet checked in the browser.

## 16. Courses without text steps: worked-example boards and chapters (5 Dec 2026)

The owner on 5 Dec 2026: the text steps in courses are unreadable; study should be quick, visual and have a hook. Keep the videos and interactive pages, and explain the rest in a structured, mathematical way on a canvas that stands out. On the first draft they added that a white block on the cream page "is just getting blended"; it needs a solid black or strong edge and a real paper texture. The backend and content side is in `docs/prototype-2-implementation-notes.md` §2.18; the board kit and its authoring guide are in `apps/api/demo/boards/`.

Files: `features/learn/kinds.tsx`, `LessonScreen.tsx`, `journey.tsx` (`chaptersOf`, `ChapterMark`), `CourseScreen.tsx` (the chapter entry on the rail), `ui/icons.ts` (`NotePencil`), `i18n/en.ts` and `bn.ts` (the `learn.board*` and `learn.chapter*` keys).

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **A sixth lesson kind, the board**, shown as "Worked example" with a pencil-on-paper glyph (Bangla "হাতে-কলমে উদাহরণ"), wherever kinds show: course steps, concept lists, the lesson header, the Up next bar, kind counts | It is its own thing in a course (the step where you work the idea through), so it needs its own name rather than "Diagram" | `KINDS` lists it second, after video, in the order a chapter teaches |
| **A board is its page alone.** The lesson screen shows the header, then the sheet edge to edge on the page colour; the item's text (kept for lists and search) isn't repeated above it | The sheet opens with its own question; a paragraph above it would be the text step the owner asked to remove | Interactive and diagram pages keep their one-line instruction above, now at body size and medium weight instead of the reading size |
| **A video's text is a caption**, at body size in secondary ink, 12 dp under the player, with no end mark | Under a video it summarises; set as reading text with an end mark it read as a text lesson | Only a note (a text lesson, which courses no longer use) keeps the reading size and the end mark |
| **The course rail is headed by chapter**: wherever the concept changes, a heading row sits on the rail with "Chapter 2" small and the concept's name in its area's colour, beside a 2 dp tick in that colour. The rail runs through it (no marker to fill) and is teal through it once you've reached the chapter's first step | A 14-step list read as 14 chores; five chapters of watch, work it through, try it read as five ideas. The area colour as text and a 2 dp mark is the energy rule from §12, and *AI from zero* shows the areas changing as it goes | Chapters are read from the steps' concepts (`chaptersOf`), so a staff-made course gets them too. No headings when every step is its own concept or there is only one. The exam stays the rail's last stop (§15) |
| **Paper with a solid edge** inside every lesson page: white sheets with a grain and a 2 px ink edge, a slate sheet with a cool grey edge in the dark theme | The owner's second note above | It lives in the pages (`apps/api/demo/artifacts/README.md`, "Look"), not in the app's tokens; the app's own white surfaces are unchanged |

**Checked (5 Dec 2026).**
- Every board was screenshotted with its steps revealed (`node demo/shoot.mjs … --reveal`):
  - at 390 px in both themes, and at 360 px;
  - with nothing overflowing sideways at any width;
  - each one read through, with its numbers checked.
- In the web app at 412 px:
  - *ML fundamentals* shows its five chapter headings on the rail.
  - A board lesson opens on step 1 and grows as you tap through. A board that was a note keeps its "Done".
  - A video lesson shows its caption.
  - The gradient descent playground sits on the paper sheet.
- `tsc` and `eslint` are clean on the changed files.

**Still to check on a phone:**
- The app's dark theme on a board. The app picks the theme from its own setting, so emulating a dark system couldn't show it. The pages were checked in dark on their own.
- Small screens. Below about 340 px, a figure inside a numbered step scales its labels down to roughly 10 px. The kit gives narrow phones more width (less padding), but a 320 px screen is still tight.

## 17. White, teal-blue and yellow: the palette made clear, and sheets with a ledge (5 Dec 2026)

The owner on 5 Dec 2026: the cream/beige page "is not matching up to be a premium looking app", it reads dull and boring; the combination should be white, a teal bluish colour and yellow, "more clarified, more apparent". Once the page went near-white they added that sections and feed posts no longer separated, and asked for a subtle 3D effect, not a shadow.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **No beige anywhere.** The light page is a cool near-white (`snow #F0F4F6`) with pure white surfaces; borders, dividers, tracks and pressed fills are cool greys (`#D5DDE1`, `#E4EAED`, `#E9EFF1`); text on ink is white. Dark text is `#EEF2F4` instead of cream | The cream page, tan borders and cream text together made every screen sepia, which is what read as dull | `brandColors.cream` is gone; `snow` replaces it (emblem tier 1 fill, confetti on dark). Emblem tier 3 and the team ribbon use the new `deepTeal` |
| **Teal-blue `#0B7A8C` is the accent** (5.0:1 on white), bright teal `#2BB3C0` the dark accent, deep teal `#0F4C5C` the dark Up next block | `#285763` was greyish and dusty; the owner asked for a clearly teal-blue colour | Washes and the banner label follow (`#DDF1F3`, `#5FD3DD` on ink, `#7FDCE4` on deep teal). All text pairs checked at AA |
| **XP is a clean amber `#EBA10A`** (text `#8A5A00`, wash `#FFF3D6`); Practice keeps its yellow `#F6B829` | The gold `#D2A452` was mustard next to the Practice yellow; amber sits in the same yellow family the owner asked for, deeper than Practice's | One job each still holds: amber is XP, yellow is practice and exams |
| **The ledge: a new `edge` token** (`#BFCAD1` light, `#3A424D` dark). `Raised` draws its 3 dp bottom edge in it; every white block on the page (Learn sections, course journey, Group, Progress, Profile, Settings, Library, Research lists, trail editor, Learn first) has a `border` hairline and a 3 dp `edge` bottom; paper cards get the ledge too. Bottom bars and the tab bar use `border` instead of `divider` on their top line | White on near-white needs a real edge; a thicker bottom edge reads as a sheet lying on the page, which the owner asked for, with no shadow (still banned) | Per-row groups (Practice and XP history) stay flat; a ledge on each row would look like a stack of cards |
| **Feed posts are sheets** (`SheetGap` in `ui/Raised.tsx`): each post ends on the 3 dp ledge, then 12 dp of page, then a hairline above the next post. The area rail ends the same way | The old 8 dp strip of page colour vanished once the page was near-white | Any new full-width list of posts uses `SheetGap` as its separator |
| **Lesson pages follow** (boards' `kit.css`, the hand-written diagrams and interactives, `draw.mts`): the same hex-for-hex swap, the dark sheet edge is cool grey `#C9D3D8`, and the paper grain's fibres are cool grey instead of brown | The lessons are shown inside the app and must match it | Boards rebuilt (`pnpm demo:boards`), paper re-applied (`pnpm demo:paper`), dev database refreshed (`pnpm db:seed-demo`). The archived reel generator (`videoes-archive/_generator/kit.mts`) keeps the old colours: reels have their own art styles and are already rendered |
| **Learn's lists are sheets, each in its area's colour** (owner's second note the same day: "intensify the distinction… a little colour difference or shade difference or gradient difference", naming Courses, External free and Concepts). Every course and concept is its own `RaisedTap` sheet, inset 16 dp with a 12 dp gap, pressing in like the Practice panels; across its top the area's colour washes in and fades to white (`Wash` in `ui/Wash.tsx`, react-native-svg, 13% in light and 20% in dark) | Rows on one surface ran together; the area colour is already each item's identity, so the shade carries meaning and is not decoration | **An owner exception** to the anti-pattern list (a card per row, gradients): it holds only for this single-hue fade from an area colour to nothing. Two-colour, mesh, aurora or decorative gradients stay banned. Search results, lesson rows and exam rows stay as rows |
| **A course page is one sheet per chapter**: the journey splits at each chapter into full-width sheets with `SheetGap` between them; each chapter's head is washed in its area's colour, and the course head is washed in the course's area colour, fading into the page. The rail stops at a sheet's edge; milestones and the exam stay in the sheet they follow | Five chapters on one white strip read as one long list | A course without chapters stays one sheet |
| **The Learn tiles are raised, and Practice's yellow is softer** (owner: "add 3D look to these too… the yellow colour, reduce the contrast a bit"). Continue and Practice sit on a ledge: a 1.5 dp edge round each and 4 dp under it in a darker shade of the block (`practiceEdge #D9A23A`; the Continue tile's face lifts to slate `bannerFace #262D3A` over a near-black `bannerEdge #07090D`, since a ledge darker than ink could not be seen). The yellow is now `#F3C55B` (was `#F6B829`), deep `#E8B44A`; dark `#E2B45A` | The tiles were the only flat blocks left on Learn; the old yellow glared against the near-white page | The softer yellow reaches every practice surface (the Practice band, exam lead, practice buttons). Ink on it is 10.9:1 |

## 18. Research in the tab bar, Reels from Home's header (5 Dec 2026)

The owner on 5 Dec 2026: swap Reels and Research. Reels "is a totally new page", so it should not take a tab of its own; Home keeps one thing, the feed, with a Reels button at the top right; and in the bottom bar, Research takes Reels' place.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Tabs: Home · Learn · Explore · Research · Profile.** The Research tab (`app/(tabs)/(research)/research.tsx`, `features/research/ResearchTab.tsx`) is the title at the tabs' header height with paper search on the right, then the same page the Home pane had (`ResearchHome`: desk, reading paths, papers). Its tab glyph is Phosphor's `Flask` | The owner's instruction. Research is the main attraction (§3), and a tab of its own makes it one tap from anywhere | Search moved from the papers row to the tab's header, so the page has one search, not two. The shared routes folder is now `(home,learn,explore,research,profile)`. Cold-start deep links to research screens (paper, roadmaps, trails, library, paper search) pin to the Research tab |
| **Home is the feed only.** No `Feed | Research` sub-tabs; the `homePane` preference is gone. The header is Create on the left, the wordmark in the middle, Reels and Notifications on the right, with a `border` hairline under it that starts the feed's first sheet | One tab, one job | The feed's empty state "Open Research" and Explore's "See all" on trending papers open the Research tab (`go.research`) |
| **Reels is a full-screen page over the tabs** (`app/reels.tsx`, `ReelsFeed`), opened by the header's film glyph (`go.reels`). Back at the top left beside the title, the sound switch and "post a reel" on the right, light status bar | "Reels is a totally new page": it is immersive video and needs no tab bar under it | The tab bar no longer has an immersive black mode (§9 row superseded). `/reel/[id]` (one reel) is unchanged |
| **The language switch left the header: the language is chosen in Settings only** (the Language segmented control, §11), and the wordmark still follows it | The owner, later the same day: "Remove this Bangla English toggle button from here. It can be only accessible from the settings menu." | The `header.langToggle` strings are gone. This supersedes the §1 brief's "EN/বাং switch… on the right" |
| **The Prototype v1 doc is not edited** | It is the source of truth for scope; app navigation follows the owner's later instructions, as with the 26 Nov brief | `project-context.md` §2.2 is updated to match |


## 19. One depth language on every screen (5 Dec 2026)

The owner on 5 Dec 2026, after finding an exam page still flat: "align each and every view and page to a similar kind of UI design pattern", the 3D effects and colour distinctions of §17 included, Research too (its content is still dummy), so later work can just continue the design. UI only; no feature changed.

**The primitives** (all in `ui/Raised.tsx` unless named; never hand-roll a ledge):

| Form | Use it for | Look |
| --- | --- | --- |
| `Sheet` | A full-width white block: a list of rows, a section's content | `border` hairline on top, 3 dp `edge` ledge under it, nothing at the sides. The heading sits on the page above it |
| `Raised` / `RaisedTap` | An inset panel (one unit: a record, rules, a list of attempts) or a card in a list (a course, concept, paper, trail) | 1.5 dp `edge` rim, 3 dp ledge, radius 12; RaisedTap presses in (ledge 3 to 1, face 2 dp down, same footprint). A card with a learn area gets the area `Wash` (`ui/Wash.tsx`) |
| `SheetGap` | Between full-width sheets in a feed | Ledge, 12 dp of page, hairline |
| `block(face, edge)` | A coloured block: a yellow lead, an ink tile, a washed tile | 1.5 dp rim and a 4 dp ledge in a deeper shade of the block's own colour. `useWashBlock()` (`theme/area.ts`) gives a wash's face and ledge from one colour; `useLedgeOf()` deepens a face you already have |
| `Button` (`ui/Button.tsx`) | Every filled button | A 3 dp ledge in a deeper shade of its fill (`accentEdge`, `practiceEdge`, `edge` under the quiet fill), pressing in inside the same footprint. Ghost dims instead; disabled is flat |

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **New tokens: `accentEdge`** (`#075E6B`, dark `#178692`), **`inkFace` / `inkEdge`** (`#262D3A` / `#07090D`, both themes) | A teal button needs a deeper teal under it; a ledge darker than plain ink cannot be seen, so a raised ink control lifts its face to slate (as the Continue tile did in §17) | Practice's Start is a slate key on its near-black ledge; the Progress head and the achievement toast use `bannerFace` / `bannerEdge` |
| **Coloured blocks stand on their own colour:** the exam's yellow lead, Practice's band (bottom ledge only, it runs on from the header), the Progress head (bottom only), the Up next banner, the Roadmaps and Trails tiles, the roadmap intro, the paper hero, Explore's area spotlight, a short text post's colour tile, the trail notice | The exam page was the trigger: a flat yellow block above flat text | A block flush with a header takes only the bottom ledge. A text post with no topic (neutral grey) uses `edge` in light and the page colour in dark, since the grey can't be deepened |
| **Detail-page heads take their area's wash**, fading into the page: a concept, an outside course, a trail (a course already did, §17) | The same colour cue as the area's sheets on Learn | A page with its own coloured header (the paper) keeps the block ledge instead; never both |
| **Sections are sheets or panels, never loose text on the page:** the exam's record and rules are raised panels and its way back to the concept is a washed sheet; practice results put the score and the level on panels; the outside course's "I finished" block, the profile head, Settings, Library, Timeline, the trail editor, Learn first and paper search's recents are `Sheet`s; Explore's recents and suggestions are panels; Explore's chip band, the notifications list and the post page's comments end on the ledge | The owner's screenshot: "Your best" and "How it works" floated on the page | Practice and XP history keep one sheet per day, the ledge under the last row only, never a card per row |
| **Cards in lists are raised and washed:** paper cards (Research, Explore), trail cards (Trails, Library's My trails), Explore's concept cards, the feed's suggested-people cards (when the feed is short) | The same family as Learn's course and concept sheets | `PaperRow`'s `raised` prop is now a no-op (Explore still passes it; delete both together). `TrailRow` has `variant: 'card' | 'row'`; Profile's trails stay rows inside their sheet |
| **Footers and bottom bars are `surface` with a `border` top line** (exam, practice session and results, lesson, comments composer, trail editor) | They were page-coloured with a `divider` line and vanished into the content | The comments send key has an `accentEdge` ledge |
| **Overlays:** bottom sheets are white (`surface`, was the page colour) with `border` edges, like the action sheet; the answer feedback in a session stands on a ledge (deeper teal under the right-answer wash) | Rows inside sheets now sit on white everywhere | `ReadingSheet`'s empty dots (page colour) still read on white |
| **Small controls:** the `Segmented` thumb stands on a 2 dp `edge` ledge | The control-sized version of the ledge | Inputs stay flat (they are holes, not objects); chips, media grids, the reels screens and the reading body are unchanged |
| **A pressable next to a fixed-height button must not have a fixed height of its own** (the paper's reading tracker, Learn first's link): it stretches or is sized by padding | A pressed `RaisedTap` takes a 2 dp top margin; a fixed height would move the row | Applies to any new raised control in a row |

**Follow-ups (not done):** a `SheetEnd` piece (a 3 dp `edge` strip) for FlashLists that can't wrap their rows in a `Sheet` (notifications, the feed head and the post page each draw their own); `CardGap` could move from `ResearchHome.tsx` to `ui/Raised.tsx`; `useLedgeOf` could fall back to `edge` for the neutral grey itself.

## 20. The paper in 11 parts: the tree and the part window (12 Dec 2026)

The owner found the Summary tab messy, hard to tell apart and unappealing, and asked for an interactive, long, scrollable 3D artifact (not a flowchart) with tap points in order, a sheet per part with a ✕, and View all. The question block above the tabs, the takeaway and the glossary are gone; the header, Before you read, Connections, Discussion and the bottom bar are unchanged. Backend: `docs/prototype-2-implementation-notes.md` §2.20.

| Decision | Why |
| --- | --- |
| **11 parts**: the owner's 10 (Key Idea, Problem Statement, Research Gap, Research Questions / Objectives, Novelty & Contributions, Methodology, Dataset & Data Sources, Key Findings & Results, Limitations, Practical Applications) plus **Figures as 09** | A paper's figures mix method diagrams and result plots; after the method and results text each has its context, and 10–11 stay the wrap-up. Method and result figures also appear inside 06 and 08 (any part a figure is tagged with) |
| **The tree** (`features/research/summary/SummaryTree.tsx`): a tree that grows down the page. A trunk down the centre (SVG, shaded round in the area's colour, swaying a little, thin at the crown and thick at the roots, with roots under a ground line); the 11 parts hang on branches alternating right and left, each joined by a knot, with a twig and a bud on each branch and a side shoot opposite | The owner's third pass (12 Dec 2026) rejected the ring: "long, vertically scrollable … a real-life thing … a pole, a tree, connected nodes … the clickable items connected". A tree gives the order (top to roots), the connection (every part on the trunk) and the length (168 dp a part, about 1,950 dp) |
| **It grows with the page's scroll**: the art is revealed down to 90% of the screen (a clip whose height follows `scrollY`); each part unfolds from its branch in perspective (`rotateY` 85° to 0, hinged on the branch side) as the growth reaches it; parts away from the middle of the screen stay turned up to 22° about the trunk, outer edge away | The 3D the owner asked for, and every part is flat and readable when it sits mid-screen. Runs on the UI thread from `PaperScreen`'s `Animated.ScrollView` |
| **Parts are the area's wash on its ledge** (`RaisedTap`), with a large mono numeral, the title (16 so "Contributions" fits the half-width card whole) and what the part holds ("4 points · 1 figure") | Vivid and separable (`design-energy`); counts say what is inside before opening |
| **A part opens in a window** (`PartDialog.tsx`), not a bottom sheet: 82% of the screen's height, centred, zooming in from the centre. Head on the area's wash: "04 / 11", the 11-step track, ✕, the title in `display`, the guide. Foot: the parts either side by number and name | The owner rejected the small sheet ("a proper pop up … 70 or 80% of the screen"). Naming the neighbours makes Previous / Next a way through the paper |
| **Each part is laid out by its kind** (`SectionBody.tsx`): Key Idea and the main research question as a headline block on the wash; statements (Problem, Gap, Data, Findings, Limitations) as a lead sentence then points; Methodology as numbered steps on a line; Contributions and Applications as large-numbered items with a bold head (the words before a colon, or the first sentence); then the part's figures | The owner: "not just a random paragraph … structured, styled". Sentences split on `. ! ? ।` followed by a capital, digit or Bangla letter, so "28.4 BLEU" and "e.g." stay whole. The same body serves View all |
| **React Native transforms on Reanimated, not three.js or Skia** | No new native module (no rebuild), fast on low-end Android, and native, accessible Bangla text. Runs on the UI thread |
| **Reduced motion: grown and flat** | `useReducedMotion()`: the whole tree shows at once and no part turns |
| **No haptic on a card tap** | `lib/haptics.ts` allows haptics only for like, follow, save, answering and refresh |
| **Retired the same day**: the bound paper (`SummaryBinder.tsx`, 11 ring-bound pages turning about a left spine with the page scroll), the ring (`PartsCarousel.tsx`, a horizontal 3D carousel turning about its centre) and the part sheet (`SectionSheet.tsx`, with the `BottomSheet` props `eyebrow`, `closeButton`, `contentKey` it alone used) | Replaced by the tree and the window above |
| **View all is a screen** (`paper/[id]/summary`, rises from the bottom, ✕ to close): every part on its own `Sheet` with an area `Wash` head, and a sticky row of part numbers that jumps | Each part stays clearly separate; the numbers make an 11-part page quick to move through |
| **Figures keep white paper in the dark theme** | They are drawn for white; a hairline frames them. A tap opens the zoom viewer (the window closes first) |
| **Colour jobs**: area hue = trunk, branches, knots, part and window-head wash, numerals, markers, step rings, the track; teal = actions and Previous / Next | One job per colour (`design-no-ai-slop`) |
| **Fixed with it**: tapping the scrim of any `BottomSheet` now closes it | `KeyboardView` covered the scrim; it now passes touches through (`pointerEvents="box-none"`) |

## 21. A quiz after every chapter (12 Dec 2026)

The owner on 12 Dec 2026: every course had one exam after it finished; each chapter also needs a small quiz at its end, with the big exam after the whole course. The backend side is in `docs/prototype-2-implementation-notes.md` §2.21.

Files: `api/types.ts` (`CourseChapter`, `QuizKind` gains `chapter`), `features/learn/journey.tsx` (`chaptersOf` now reads the server's chapters; `Rail` exported), `exam.tsx` (`ChapterQuizStop`, `passRule`), `CourseScreen.tsx`, `LessonScreen.tsx` and `LessonParts.tsx` (Next into the quiz), `ExamScreen.tsx`, `PracticeSession.tsx`, `PracticeResults.tsx`, `rows.tsx`, `i18n/en.ts` and `bn.ts` (the `quiz.*` keys).

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **The quiz closes its chapter's sheet**, on the same rail as the steps: a step's square in Practice's yellow with a question mark (filled with a check once passed), "Chapter 2 quiz", the facts (the time only when timed: "3 questions · Pass 60%"), then the record or "+10 XP for passing", and Take or Retake on the right | Yellow is Practice's and the exam's colour, so the quiz reads as a test, not another lesson. The question mark tells it from the exam's glyph. Inside the chapter's sheet it belongs to that chapter | Once the chapter's steps are done and the quiz isn't passed, its row is washed pale yellow, as the current step is washed teal. The last chapter runs: steps, Finish (+50 XP), its quiz, then the course exam |
| **Chapters come from the server** (`course.chapters`), each with its quiz. Headings show when they help (more than one chapter, and not every step its own), or whenever a chapter has a quiz (a one-chapter course with a quiz gets its "Chapter 1" heading) | One rule for chapters on both sides, and a quiz needs its chapter to follow. The client rule matched concepts by name; the server matches by slug | `chapters` is optional in the type, so a response from an older API shows the course without chapters rather than failing |
| **Learners meet each quiz in the flow, without a gate.** The first time a learner crosses a chapter's end (Next on its last lesson, in a course not yet finished) with that quiz never taken, the button reads "Chapter 2 quiz" (yellow), saves progress and opens the quiz in place of the lesson, so its results lead back to the course. On the course page, right after such a chapter, the bar offers "Take the chapter 2 quiz" with Skip beside it | Lessons move with `router.replace`, so a learner could cross every chapter without seeing the rail. A quiz taken once (passed or not) never interrupts again, and revisiting a lesson already passed never leads into a quiz; it stays on the rail | Skip opens the next lesson and is remembered while the course page stays open, so coming back doesn't offer the quiz again before the next lesson is done. Nothing is locked: a learner can still open any step |
| **A tap on the rail opens the quiz's page** (the exam page): "Chapter quiz", the quiz's title with its course under it, the three figures, your best, the rules and your attempts, then back to the course | One pattern for every quiz stop; the page says what it asks before a run starts, since leaving a run forfeits it | The page and the run are worded as a quiz for this kind: "Start the quiz", "Leave the quiz?", "Finish the quiz", "Quiz complete", "Retake the quiz", and the last rule. Everything else is shared with exams |
| **Chapter quizzes stay off Practice's lists** | Practice lists whole-course exams and concept exams; a chapter's quiz belongs on its course | Practice asks for `kind=course` and `kind=concept`; nothing there changed |

**Checked (12 Dec 2026).**
- `tsc` and `eslint` are clean on the changed files.
- In the web app at 390 px against the dev API: *ML fundamentals* shows five chapter sheets, each ending on its quiz ("3 questions · Pass 60%", "+10 XP for passing"), and the last sheet ends Finish, Chapter 5 quiz, Course exam. A chapter quiz's page reads "Chapter quiz", names the course, says "You haven’t taken this quiz yet. Passing it earns +10 XP." and starts with "Start the quiz".

**Still to check on a phone:**
- Next on a chapter's last lesson going into the quiz, and the results' Done landing back on the course.
- The course bar's "Take the chapter N quiz" and Skip on a narrow screen, in Bangla ("অধ্যায় 2-এর কুইজ দিন" is the longest label).

## 22. Paper search opens in place, by meaning (12 Dec 2026)

The owner on 12 Dec 2026 asked for a search that understands meaning ("delivery" also finds shipping and shipment), fixes misspellings by itself and suggests while you type. Its button had to "expand the search icon smoothly from blur to clear", change things "at that area", and never feel like a new page. The backend side is in `docs/prototype-2-implementation-notes.md` §2.22.

Files: `features/research/search/ResearchSearch.tsx` (the header that opens in place), `PaperSearchPanel.tsx` (what shows under the field), `usePaperSearchState.ts` (shared state), `ResearchTab.tsx` and `research-v2/ResearchV2.tsx` (both headers use it), `PaperSearchScreen.tsx` (the Library's search page, now the same panel), `PaperRow.tsx` (`highlight`), `api/research.ts` (`usePaperSearch`, `usePaperSuggest`), `api/types.ts`, `api/query.ts`, `ui/icons.ts` (`ArrowUpLeft`), and `i18n/en.ts` / `bn.ts` (the `paperSearch.*` keys; the placeholder is now "Topics, ideas, titles or authors").

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **The search icon becomes the field.** A 42 dp circle fades in behind the glyph and widens into the capsule field, from the button to the left edge. The glyph rides the field's left end into place, shrinking from 24 to 19 dp, and hands over to the field's own quieter glyph as it lands. The title (with the V1/V2 switch in development) blurs and slides away; a back arrow and the text field come in from blur to clear, a beat after the field starts growing | The owner's words: the icon itself expands, from blur to clear, with no pop and no new page. One object turning into another reads as the same control, not a screen change | 280 ms to open and 220 ms to close, both on a strong ease-out (`Easing.bezier(0.23, 1, 0.32, 1)`), all on the UI thread (Reanimated shared values: `shape` for growth, slides and blur; `fade` for opacity). Only the field's background, which is absolute and has no children, animates its width; everything else is transform, opacity and `filter: blur`. Blur needs Android 12 (RenderEffect); elsewhere the same motion plays without it |
| **The page under the header cross-fades to the search, in place.** Research's page settles back (scale 0.985) and the search panel slides down 10 dp over it, from blur to clear. Closing reverses it; the page underneath was never unmounted, so its scroll position and state are as they were | Not a route: nothing navigates, so it never looks like a new page, and back returns to exactly where the reader was | Android back closes the search first (only while Research is the screen in front). Opening a paper from the results pushes the paper; back returns to the results, still open |
| **Inside the panel, a view change cross-fades** (start ↔ suggestions ↔ results): the new view rises 6 dp as the old fades, 180 ms. Rows that change with each keystroke don't animate | Switching views is occasional and explains what happened; keystrokes come too fast to animate | Suggestions keep the last answer on screen while the next loads (`placeholderData`), and drop at once any completion that no longer continues what is typed, so the list follows the typing without blinking. A new search keeps the last results, dimmed to 45% (a 160 ms opacity transition), until its own arrive, instead of flashing a skeleton |
| **Three views.** Before typing: a line inviting a description in your own words ("in English or Bangla"), then recent searches. While typing: what is typed (always first and never moving), "Did you mean …" for a misspelling, completions with the added part in bold and an arrow that puts a completion in the field, then matching papers (area glyph, title, area). After searching: what the search understood, then the results | The first view teaches that the search understands meaning; the typed row means searching is always one tap away, even before suggestions arrive | Area chips stay above all three and filter suggestions and results. Search runs on the keyboard's search key or a tapped suggestion, and remembers the query on the device |
| **The results say what was searched.** "Showing results for **shipping** · Search instead for **shiping**" (an automatic correction, with the way back), "Did you mean **…**?", and "Also searched" chips for the related words (synonyms, acronyms, words close in meaning; not plain plurals). A chip searches that word | A smart search must show its working, or its matches look random | Each result marks the matched title words on the pale teal wash of a selection (`PaperRow`'s `highlight`), and a paper matched only by meaning says "Close in meaning" under its title |
| **Reduced motion** keeps the fades and drops the growth, slides, blur and scale: the field takes its open shape while hidden and fades in, in 160 ms | Fewer and gentler, not none: the fade still explains the change | The view swaps inside the panel keep a 140 ms fade |
| **One search everywhere.** V1's and V2's headers use the same component. V2's icon used to jump to its Explore section; now it opens in place too. The Library's search page (`/paper-search`) keeps its own bar but uses the same panel and state, so it is the same search | One behaviour to learn, one place to fix | V2's Explore section keeps its own inline filter field |

**Checked (12 Dec 2026).**
- `tsc` and `eslint` are clean. A Hermes export for Android bundles.
- Web app at 390 px against the dev API, in headless Chrome, one capture at each stage:
  - Closed: V1 switch, "Research", search icon.
  - 90 ms in: the field is almost full width, and the panel is cross-fading over the page.
  - Open: back arrow, the field with its placeholder and caret, the area chips, the hint.
  - "transfomer": the typed row, then "Did you mean **transformers**?", then two papers.
  - Searched: "Showing results for **transformer** · Search instead for **transfomer**", with "Transformers" washed in the titles.
  - "how do computers recognise pictures": "Also searched" image, machine, recognition, images. The vision papers come first (ViT, ResNet), with "Image" and "Recognition" washed.
  - Back: the Research page exactly as it was left.
- That run found one fault, now fixed: the Android back listener was also registered on web, where React Native logs an error for it. It is now registered only on Android.

**Still to check on a phone:**
- Feel on a release build on a low-end Android: the field's growth, the glyph's hand-over, the blur (Android 12 and later only), and the page settling back.
- The keyboard opening with the field, and the results list above it.
- Android back closing the search first, then leaving the tab.
- Bangla typing and Bangla results; Bangla's longer placeholder in the field.


## 23. V1's Research tab: Papers (V2's Explore, with a filter sheet) and Roadmaps (12 Dec 2026)

Three requests from the owner on 12 Dec 2026, one after another:
1. On V1's Research page, keep the Library and Reading paths, and replace the Papers zone with V2's Explore section.
2. In V1 only, put Explore's three filters (domain, difficulty, used for) behind a filter button. Several domains can be chosen; difficulty and "used for" take one each, and a new choice replaces the old.
3. Split V1's Research tab into two sub-tabs: **Papers** (the papers section) and **Roadmaps** (Roadmaps, Trails and the Library).

Files: `features/research/ResearchTab.tsx` (the two sub-tabs), `features/research/ResearchHome.tsx` (now the Roadmaps pane), `features/research-v2/sections/Explore.tsx` (a ref, `filterMode`, the filter button, the active-filter chips and the filter sheet; a FlashList now), `features/research-v2/recommend.ts` (`explore()` takes a list of domains), `features/research-v2/strings.ts` (`rx.filters`, `rx.filtersOn`, `rx.domain`, `rx.pickAny`, `rx.pickOne`, `rx.reset`, `rx.showResults`, `rx.showResultOne`, `rx.clearAll`, `rx.removeFilter`, in English and Bangla), `features/research-v2/ResearchVersions.tsx` (comment) and `features/research-v2/README.md`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Sub-tabs Papers · Roadmaps** under the tab's header, with the shared `SegmentedTabs`. Papers opens first. A pane mounts when first opened and stays mounted while hidden | The owner's split. Papers first because reading papers is what the tab is for. Staying mounted keeps each pane's scroll position and filters | Tapping the Research tab again scrolls the pane in front to the top. The header search (§22) covers both panes |
| **Roadmaps pane: Reading paths first (Roadmaps, Trails tiles), then Library** (the desk row: up next, this month, pick fields or start a roadmap, with See all) | The pane is named after roadmaps, so they lead | Same tiles and desk as before, in a plain ScrollView |
| **Papers pane is V2's `ExploreSection`, the same component, not a copy** | The owner asked for V2's Explore as it is. One component means a fix shows in both versions and they can't drift apart | V1, which release builds show, now imports from `research-v2/`. The README lists what it needs and no longer says "delete this folder" for "Keep V1 only" |
| **`filterMode="sheet"` (V1 only).** A filter button sits beside the search box, white with a hairline like the box while no filter is on. Once any filter is on, it is filled with ink like a chosen chip and shows the number on. Under the box, each active filter is an ink chip with ✕, then "Clear all" | The owner asked for a proper filter button. The chips show what is narrowing the list without opening the sheet, and remove one filter in one tap | V2 keeps `filterMode="inline"` (tiles and chip rows on the page; a tile opens its domain in place with topics to follow). V1 has no domain-in-place view and no topic follows on this page |
| **The filter sheet:** *Domain* ("Choose any") as two-column tiles, each white with a hollow ring while off, and washed in the domain's colour on its own ledge with a filled check while on (`accessibilityRole="checkbox"`). *Difficulty* and *Used for* ("Choose one") are single-choice chip rows with All. Footer: Reset, and "Show N papers" | It keeps the colour of the old domain tiles, while the ring and check say "several allowed" where the chips say "one". Choices apply as they are made, so the button's count is always the true result | Closing the sheet any way keeps the choices. Reset clears all three |
| **Explore is a virtualised list.** The papers are a FlashList's rows; everything above them is its header. Before, it was a ScrollView that drew every card | The collection will grow. V2's Explore gets the same list, unchanged to the eye | The search box keeps focus while results change (checked at each keystroke). Pull to refresh refetches the papers (new for V2's Explore too) |
| ~~Cards open V2's paper page~~ **Superseded the same day (owner's request): in V1, a card opens V1's own paper page** (`/paper/[id]`, the 11-part summary tree of §20), through Explore's `onOpenPaper` prop. ~~The 20 sample papers still open V2's page~~ (gone with §26: every paper is a library paper) | The owner wants the 11-part page back as what a tap on a paper opens. Sample papers exist only on the device (no `apiId`), so V1's page, which loads from the server, cannot open them | V2's Explore passes no `onOpenPaper` and opens V2's page as before. V2's page records the reading history behind "Related to what you read"; V1's page does not, so in V1 that shelf now learns only from sample papers. When the sample papers go (follow-up below), that shelf needs the server's reading history instead |
| **V1's old area chips (All · For you · each field) and its Trending / Newest sort are gone** | The filter sheet does that job | The "For you" (interests) filter is no longer on this page; interests still choose the desk row. `research.sortTrending`, `research.sortNewest`, `research.sortLabel` and `research.noPapers` are now unused and left in `en.ts` / `bn.ts` |
| **Two searches, two jobs.** The header glyph is the full search by meaning (§22); the Papers box filters the list below it, on the device | As V2 already had it | If the owner wants one search, drop the Papers box, since the header search finds more |

**Checked (12 Dec 2026).**
- `tsc` and `eslint` are clean.
- Web app at 390 px against the dev API, in headless Chrome:
  - Papers (default): the search box with the filter button, "28 papers", the cards. Typing "vision" keeps the field focused at every letter and gives 8 papers.
  - Filter sheet: Computer vision and LLMs chosen together (both washed with a check), then Beginner, then Intermediate. Intermediate replaced Beginner, the button read "Filters, 3 on", and "Show 7 papers" closed the sheet onto 7 papers. The chips read Computer vision ✕, LLMs ✕, Intermediate ✕, Clear all.
  - Roadmaps: Reading paths tiles, then Library with Up next.
  - V2's Explore, switched to with the V1/V2 chip, looks as before.
  - No console errors or warnings.
  - Later, after the `onOpenPaper` change: tapping the ViT card ("What if a picture is just a sentence of patches?") in V1's Papers opened `/paper/<uuid>` with "The paper in 11 parts" (01 Key Idea … 11). Tapping the LeNet sample card opened `/rx/paper/lenet`.

**Still to check on a phone:**
- The filter sheet's height on a short screen (it scrolls inside its 85% cap).
- The keyboard over the list while typing.
- Pull to refresh.
- The Bangla labels in the sheet.

**Follow-up (before a release build):** V1 shows V2's editorial drafts to everyone: headlines, difficulty, reading times and "used for" tags that are not reviewed content. Before release, the team needs to review them (difficulty and "used for" drive the filter sheet). The sample papers are gone (§26).

## 24. The Roadmaps pane: the Library in ink, Trails beside it, the fields on a 3D ring (12 Dec 2026)

The owner on 12 Dec 2026 redesigned the Roadmaps sub-tab (§23):
- At the top, the Library section in a colour of its own, with a larger "Library" heading and a raised Trails button (icon and small label) on the same line, at the right.
- Below that, a divider, then Roadmaps: no Roadmaps button. Instead, "a 3D holographic, horizontally scrollable" ring of the five fields: you swipe sideways to turn it, and a field shows its roadmap. It must be smooth, with no stutter.

This supersedes §23's Roadmaps pane (reading-path tiles first, then the Library).

Files: `features/research/ResearchHome.tsx` (the pane), `features/research/RoadmapRing.tsx` (new: the ring), `features/research/RoadmapsScreen.tsx` (its field head and timeline are now `RoadmapBody`, shared with the pane), `i18n/en.ts` / `bn.ts` (`research.ringHint`, `research.openLibrary`).

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **The Library is the page's one ink block** (`banner` / `bannerEdge`: ink in the light theme, deep teal in the dark), with the one desk row inside it and "Open your library →" under a faint rule. The heading "Library" is `display` (26), outside the block | "Differently colour coded": the banner tokens already mean "your own reading" (Home's Up next), and one ink block per screen is the rule | The desk rows are drawn for ink (`bannerAccent` labels, `onBanner` text). "Start the … roadmap" now turns the ring to that field and scrolls to it, instead of opening the Roadmaps screen |
| **Trails is a raised button** on the heading's line: the amber wash Trails always had, its glyph and "Trails", on its ledge, pressing in (`RaisedTap`) | The owner asked for a proper 3D button that is easy to see | Trails' one-line hint moved to the button's accessibility hint |
| **The ring.** Five cards on a circle, seen from a little above. The front card is full size. The side cards turn away (`rotateY`), shrink and stand slightly higher. The far ones are faint behind them. Swipe to turn; it lands on the nearest field. Tap a side card to turn it to the front; tap the front card to scroll down to its roadmap | The owner's design. Snapping to a field means the ring always rests with exactly one field in front, so "which roadmap is showing" is never ambiguous | The front field's roadmap (`RoadmapBody`) shows under the ring and changes, with a 240 ms fade, when the ring settles on another field. The ring opens on the user's first field, or else the first field |
| **Smoothness: all motion on the UI thread.** The finger drives `progress` (in fields) directly. On release, its speed goes into a spring (`damping 20, stiffness 150`, carrying the release velocity) that lands on a whole field, at most two past where the swipe began. Every card, beam and floor ring is a pure function of `progress` in a worklet. React hears only when the ring settles (`scheduleOnRN`). A light haptic tick marks each field passing the front | No JS work per frame, so nothing on the JS thread can make it stutter | Checked in headless Chrome with a frame timer during a swipe and a tap-to-turn: 89 frames each, none over 25 ms (max 10.5 ms). On a real low-end Android this is still to check |
| **"Holographic", made from the app's own parts.** Each card is its field's wash block on its ledge, with a faint scanline grain. One white light band sweeps the front card every few seconds. The front card floats ±3 dp. Under the ring is a projector: a filled pad, two ellipses and a slowly turning dashed ring, casting a beam of the front field's colour up to the card. The beam fades from its colour to nothing. Beam and pad cross-fade between fields as the ring turns | The owner asked for holographic motion graphics. Building them from the area colours, ledges and single-hue fades keeps them in the app's visual language instead of neon, rainbow or glass | **An owner exception** to the standing ban on holographic and glow effects, for this ring only. No neon glow, no multi-colour gradients, no glass. Reduced motion keeps the turning and drops the sweep, the float and the floor spin |
| **Cards are solid from the sides forward;** only the far cards are faint | The first build made the side cards translucent, and the far cards' names showed through them | Card width 166 and padding 14, so the longest names ("ML fundamentals", "Transformers") wrap between words |

**Checked (12 Dec 2026).**
- `tsc` and `eslint` are clean.
- Web app at 390 px against the dev API, in headless Chrome, captured at each stage:
  - Library heading with the Trails button, then the ink Library block (Up next, Open your library).
  - The divider, Roadmaps and its hint, the ring with LLMs in front.
  - A touch swipe left turned it to ML fundamentals, then on to Deep learning, and the roadmap below became Deep learning (2 of 4 read).
  - Tapping the right-hand card turned Computer vision to the front, and its roadmap showed (0 of 2 read).
  - No console errors.

**Still to check on a phone:**
- Feel and frame rate on a low-end Android.
- The haptic ticks.
- The swipe beside vertical scrolling (the ring claims horizontal drags only).
- The dark theme (deep teal Library block; the projector on the ink page).
- Bangla's longer hint.

## 25. The roadmap ring rebuilt as a real 3D hologram (12 Dec 2026)

The owner rejected §24's ring: it looked like "the squared banner put on semi-3D paper", not a 3D model. They asked for it to be redesigned from scratch as a realistic holographic 3D model: side-scrollable, interactive and clickable. They also said to forget the app's design rules and patterns, **for this piece only**.

§24's card ring (`RoadmapRing.tsx`) is deleted. The Library block, the Trails button and the roadmap below the ring stay as in §24.

**New dependencies:** `three`, `@react-three/fiber` and `expo-gl` (installed with `expo install`), plus `@types/three` (dev).
- `expo-gl` is a native module. The Android development build must be rebuilt (`eas build --profile development`) before this screen works on a phone.
- The web build works now.

**Files:**
- `features/research/holo/`:
  - `HoloRing.tsx`: the stage, the touch layer, the caption.
  - `ring.ts`: `RingController`, the physics and hit-testing.
  - `stage.ts`: the three.js scene.
  - `models.ts`: the five models.
  - `materials.ts`: the shaders.
  - `fiber.ts` / `fiber.native.ts`: the web or expo-gl renderer.
- `features/research/ResearchHome.tsx` and `ResearchTab.tsx`: an `active` flag, so the renderer stops when the pane is hidden or the tab loses focus.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Real WebGL with three.js through React Three Fiber**, not transformed views | Only a real renderer gives perspective, depth, lighting, additive light and models you can turn | About 1 MB of JS for three. The scene is built once in plain three.js (`buildStage`) and mounted as one `<primitive>`; React never re-renders it per frame |
| **One model per field, built from geometry, no assets:** <ul><li>ML fundamentals: a loss surface with a ball spiralling down to the minimum, leaving a trail;</li><li>Deep learning: a 3-5-5-3 network in 3D with signals flowing along its links;</li><li>Computer vision: an eye with iris and pupil, gyro rings, and a scan ring sliding over it;</li><li>Transformers: four layers with tokens on top, attention arcs between them, and data rising through;</li><li>LLMs: a double helix of tokens with a wave of "writing" running up it.</li></ul> | Each field reads at a glance, and the models stay small (no downloads) | Models are about 1.3 units tall, centred, and each has its own idle motion (`update`) |
| **The hologram look.** A shader with rim light (faces seen edge-on glow), fine scanlines drifting up, one bright band sweeping through, and a slight irregular flicker. Drawn edges on every model. Additive light on a near-black stage (`#02050b`). Each model has its own glow and a floor marker | What makes a projection read as light rather than a solid | One tint per field (`HOLO_TINT`), brighter than the app's area colours because it is light on black |
| **The stage:** <ul><li>a machined metal projector under the front slot, lit by a key light and a tinted point light;</li><li>a glowing emitter and rings, and a beam widening upwards with streaks;</li><li>150 particles rising in the beam;</li><li>a polar grid floor fading into the dark, the orbit ring and a dashed track that turns with the ring;</li><li>a starfield behind.</li></ul> The beam, particles, floor and rings take the front field's colour, blended as the ring turns | Grounds the models in a place and gives depth cues (floor, scale, parallax of the stars) | Particles are placed with a hash. The first version used golden-ratio steps for angle and height, which locked them onto one spiral |
| **Interaction, outside React.** `RingController` holds the ring position. A drag follows the finger, smoothed. Release hands its speed to a critically damped spring (k 70) that lands on a whole field, at most two past the start. A tap picks the model nearest the touch on screen (positions projected each frame), favouring the one in front: a side model turns to the front, and the front one scrolls to its roadmap. Each field passing the front gives a haptic tick and updates the caption. Settling updates the roadmap below | Touch is read by an invisible Gesture Handler layer above the canvas, so it behaves the same on web and native, and vertical page scrolling still works (horizontal drags only). Accessibility: the stage is "adjustable", with increment/decrement and activate | The frame loop runs on the JS thread (React Three Fiber). It is light (one scene, about 60 draw calls), but a low-end Android is the real test |
| **Caption:** "01 / 05" in the field's tint over its name, at the top of the stage, fading as it changes | The name must be readable without reading the model | Replaces §24's names on cards |
| **The neighbours are named too** (owner, same day): over the model at each side, its name in faint grey (`#C3CEDC`, at most 50% opacity). It follows the model every frame (projected positions, written to a Reanimated shared value from the render loop) and fades out towards the front, where the caption names it, and towards the back | So the next field either way is never a guess | A name is kept inside the stage near its edge ("Computer vision", "ML fundamentals"), so it is never cut off |
| **Stops when unseen.** `frameloop` is `never` while the Roadmaps pane is hidden or the Research tab is not focused | No battery or GPU spent on an invisible scene | Still renders when the pane is scrolled so the stage is off screen; a follow-up could pause on scroll |

**Checked (12 Dec 2026).**
- `tsc` and `eslint` are clean.
- Web app at 390 px against the dev API, in headless Chrome with software WebGL (SwiftShader):
  - all five models render, with the beam, particles, floor, stars and caption;
  - a touch swipe turned the ring and the roadmap below followed;
  - a tap on a side model turned it to the front.
- The only console message is a deprecation warning (`THREE.Clock`) from inside React Three Fiber.
- Frame times under software rendering (about 47 ms) say nothing about a phone's GPU and were not used as a measure.

**Still to check on a phone (after the dev build is rebuilt):**
- Frame rate and feel on a low-end Android.
- Taps on the side models.
- The haptic ticks.
- Vertical scrolling past the stage.
- Battery while the pane is open.

## 26. The paper library: every paper in the app's code, all 11 parts each (12 Dec 2026)

The owner's request: no paper is fetched from the server. Paper details are kept locally. All papers are the same and have the same 11 parts. The list goes from 28 to 20: keep the 8 real papers, drop 8 of the 20 samples, and make the other 12 full papers like the 8.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **One paper library, `packages/shared/src/papers/`** (`@doshomik/shared/papers`): one file per paper, with metadata, links, the whole card (`cards.en`, `cards.bn` where written) and its figures. The app and the API's seed both read it | One source of truth. The app shows a paper with no request, offline too. The type requires all 11 sections, so a paper cannot be added with a part missing | To add a paper: write its file with a new fixed id and add it to `PAPER_LIBRARY`; the seed puts it in the database. Content changes ship with the app (an update) |
| **20 papers, four per area.** Kept: the 8 real ones. From the 20 samples, kept: LeNet, AlexNet, Batch Norm, GANs, LSTM, Random Forests, XGBoost, DQN (Nature 2015), Bahdanau attention, T5, FlashAttention and InstructGPT. Dropped: VGG, YOLO, U-Net, CLIP, SVM, Chain-of-thought, LoRA and RAG | Four per area keeps the filter sheet and the hologram roadmaps balanced. Among the samples, those used by the trails or adding a "used for" tag (DQN is the only *games* paper) were kept | The trails lost their dropped steps (a YOLO, a VGG, an SVM, CoT/LoRA/RAG); the LLM trail now goes T5 → GPT-3 → InstructGPT, and the training-tricks trail ends on FlashAttention |
| **The 12 new cards were written for this**, in English, to the same shape as the 8: one or two questions, three to five contributions, four to five method steps, three applications | So every page has the same 11 parts | Facts were taken from the papers as far as known. The team should review them before release, like the 8 |
| **Bangla:** still 3 of 20 (Adam, ResNet, Attention) | Writing 17 Bangla cards well is its own job | The page says "English only" for the others, as before. Follow-up: Bangla cards |
| **Figures are described in words, with no images.** Each paper has two or three: label, caption, what it shows, and a "See it in the paper ↗" link to the PDF (page given when known) | The figure images belong to the publishers. The 24 cut so far are `demo_only` on the server and never served in production, so they cannot ship inside the app. Text figures give all 20 papers the same part 09 | The 8 papers' figure images no longer show in dev either (the app reads no figures from the server). Images can come back per paper with an open licence or permission (`PAPER_FIGURE_REUSE_BASES`) |
| **Same ids on both sides.** Each library paper has a fixed UUID, the server's `papers.public_id`. `apps/api/src/scripts/paper-library.ts` puts the library into the database on every `db:seed` and `db:seed-demo`: it matches by id, else by title (databases seeded earlier), and sets the id, metadata and card to the library's. It adds Learn first for a paper with none, adds missing citations, and outside production replaces the roadmaps | Saves, reading steps, notes, discussion, Learn first, lineage, roadmaps and search are the student's or the server's, and must refer to the papers the app shows | A Learn first link whose lesson was renamed by the demo content falls back to the topic's first lesson. Roadmaps now use the new papers too (27 steps), and there are 29 citations |
| **The paper page reads the library** (`features/research/library.ts`, `usePaperDetail`): no skeleton, no waiting. The student's saved state, reading step and note are laid over it when `GET /papers/:id` answers. A paper not in the library (one staff add later) still opens from the server | The owner's "no fetching" is about the paper. The student's own state can only come from their account | Follow-up: a light endpoint for the state alone (that request still returns the whole card, which the app ignores) |
| **The Papers list is built from the library** (`research-v2/data.ts`); the `/v1/papers` query only brings saved and reading state. V2's catalog (`mock/catalog.ts`) is now editorial only, keyed by library key | The list is always all 20, even while offline | Citation counts are not shown (they are live numbers, not part of the library) |

**Checked (12 Dec 2026).**
- API: `tsc` is clean, and the new `test/paper-library.test.ts` passes. It checks 20 papers, four per area, unique ids, every section within the database's limits, figures, Learn first for each, and lineage and roadmaps only from the library.
- `pnpm db:seed` on the dev database reported 12 papers added and 8 updated (their ids aligned), 12 cards, 12 Learn first sets, 19 citations and 5 roadmaps. A second run changed nothing.
- Mobile: `tsc` and `expo lint` are clean.
- Web app at 390 px, in headless Chrome:
  - Papers reads "20 papers", with saved and Completed marks from the account.
  - Tapping LeNet (a sample before) opened `/paper/9ee709a7-…` with all 11 parts.
  - Its part 09 lists three figures, each with "See it in the paper ↗".
  - No console errors.

**Still to check on a phone:** the page offline (airplane mode) and the "See it in the paper" link.

## 27. The paper brief: one paper (InstructGPT) in five open sections, Video first (13 Dec 2026)

The owner's request: redesign the paper page so a beginner gets the gist of a paper in 60 to 90 seconds by scrolling, not by opening parts. It is a prototype on **one paper**. Phase 1 shortlisted InstructGPT, ViT and XGBoost after reading each paper itself. The owner chose InstructGPT (arXiv 2203.02155). Every other paper keeps §20's 11-part tree exactly as it was.

Files:
- **Content:** `packages/shared/src/papers/briefs/` (`types.ts`, `instructgpt.ts`, `index.ts`), exported from `@doshomik/shared/papers`.
- **Components:** `apps/mobile/src/features/research/brief/`
  - `BriefSummary.tsx`: the five sections;
  - `blocks.tsx`: one renderer per block kind;
  - `parts.tsx`: `RichText`, `Kicker`, `SourceLink`, `Well`, `useSheetEdge`;
  - `VideoTab.tsx` (was `VideoPlaceholder.tsx`; see §29);
  - `DiscussionPanel.tsx`.
- **Changed:**
  - `features/research/PaperScreen.tsx`: the branch;
  - `features/social/CommentThread.tsx`: the long-press menu became `useCommentMenu`, with no change in behaviour;
  - `i18n/en.ts` and `bn.ts`: `paper.tabVideo` and `brief.*`.
- **Screenshots:** `docs/screenshots/paper-brief/`.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Isolated by content, not a flag.** A paper has a brief or it doesn't: `paperBrief(id)` looks it up in `PAPER_BRIEFS`. With one, `PaperScreen` shows Video \| Summary \| Connections and opens on Video. Without one, nothing changes (Summary \| Connections \| Discussion, the tree, View all, the part window) | Turning a paper on is the same act as writing its content, so a half-made brief can't go live by accident. The branch is in one place, at the tabs | To roll out: write `briefs/<key>.ts`, add it to `PAPER_BRIEFS`. To roll back: remove it from the list. No migration, no server change |
| **The 11-part card is untouched.** The brief lives beside `LibraryPaper.cards`, not in place of it | The owner: don't overwrite or migrate the extracted content. The API seed, search documents and Learn first still read the 11 parts | Two sources describe InstructGPT. When briefs replace the tree everywhere, decide whether the card stays as the seed's and search's text |
| **Typed blocks, not page code.** A section is a key, a one-line lead and a list of blocks: `contrast`, `goals`, `flow`, `note`, `stats`, `bars`, `table`, `findings`, `points`. The app draws each kind one way | The same design works for every paper, and a brief is data an editor can write. Each section still gets its own composition from the blocks it uses | A new kind of visual (a line chart, an image of a figure) is a new block kind and a renderer in `blocks.tsx` |
| **Exactly five sections, in a fixed order**, typed as a five-item tuple. Titles come from i18n (`brief.problem` … `brief.limits`); leads and blocks are content | The five are the same for every paper, so their names are UI | Bangla titles are in place; brief content is English (`lang: 'en'`), and the page says so when the app is in Bangla |
| **Everything open.** No tree, no part window, no Previous or Next, no View all or Read all, no counters, no expanders. The only taps are links to the paper's pages, the discussion and the tabs | The owner: scroll to understand, not click to reveal | §20's components stay for the other 19 papers |
| **Depth:** each section is a white sheet with a 1.5 dp rim and a 4 dp ledge in **ink** (light theme) or the tertiary slate (dark). Its head is a band in the page colour: an accent number, an 18 bold title and a 16 serif lead. Inside, figures, numbers and lists sit in sunken wells (page colour, thicker edge on top). Bars stand on a ledge of their own colour | The owner asked for strong, visible 3D. The grey `edge` ledge of §19 read too faint between big white sections, as the first screenshots showed. Ink is the edge the owner asked for on the lesson pages' paper (5 Dec 2026). Sunken wells keep figures dimensional without making them look tappable | The ink ledge is for the brief's sheets only, not a new default for `Raised`. If the owner wants it app-wide, it's a token change in `ui/Raised.tsx` |
| **One palette.** Teal (the accent) marks numbers, the steps and the bars that carry each chart's point; everything else is ink and greys. No colour per section | The owner: consistent colours, not rainbow categories. One job per colour (§17) | The area colour stays on the hero only |
| **Figures are redrawn, never copied.** The diagram (Figure 2), the use-case chart (Table 1), the dataset table (Table 6), the preference bars (Sections 1 and 4.1) and the hallucination bars (Section 1 and Figure 4) are drawn from the numbers the paper prints. Each says "Redrawn from … · p. N ↗" and opens that PDF page | The paper is under arXiv's non-exclusive licence, which doesn't allow reusing its images (§26). Redrawn charts are also sharper and readable at 360 dp | No full-screen zoom: the drawings are native and sized for the phone, and the original is one tap away. With an open-licence paper, a `figure` block with the image and the zoom viewer would fit the same system |
| **Video placeholder:** a raised slate block ("Explainer video · Coming soon", the length, an honest note), then what it will cover, then "Read the summary" (switches the tab). No play button, scrubber or poster | The owner: nothing that suggests a video exists. It fits the first screen with room to spare | When the video exists, `BriefVideo` gets `status: 'ready'` and a source, and the block becomes an `expo-video` player |
| **Discussion at the end of the Summary** (restyled as a full-width comment section in §30): a count, a composer row, the three newest comments (Reply, replies inline, long-press delete or report), "See all N comments". Tapping the composer opens the existing discussion screen with the keyboard up | Same data, endpoints and rules as before. A text field at the bottom of a long, animated, sticky-tab scroll view would fight the keyboard on Android; the thread screen already handles it | If the owner wants typing in place, the page's scroll view needs keyboard-aware scrolling first (`react-native-keyboard-controller`'s `KeyboardAwareScrollView`) |
| **Research questions:** the paper states goals, not questions, so section 01 says that and lists the goals | The owner: never invent questions | Other briefs use `goals` with or without the note |
| **Limitations and future work are attributed:** "Stated by the authors · Section 5.3 · p. 19 ↗". `points.attribution` is `authors` or `editors` and the two are never mixed. InstructGPT's brief has no editors' points | The owner: keep the authors' view and ours apart | — |
| **Copy budget:** about 320 words of prose (leads, statements, notes, limitations), plus diagram labels, figures and captions | The owner's 150–250 is flexible "where context matters". The rest is the baselines, the alignment tax and the authors' own caveats | Trim per paper; the screenshot review is where length shows |

**Content check (13 Dec 2026).** Every number was checked against the PDF (arXiv v1):
- 85 ± 3%, 71 ± 4% (p. 3) and 78 ± 4%, 79 ± 4% (p. 13);
- 21% vs 41% hallucinations; about 25% less toxicity; truthful answers twice as often on TruthfulQA (p. 3);
- 1.3B vs 175B (p. 1);
- Table 1 (p. 6);
- 40 labellers (p. 2), over 96% English (p. 7), 72.6% agreement (p. 8);
- K = 4 to 9 answers ranked (p. 8);
- Table 6 (p. 33);
- Sections 5.3 and 5.4 (pp. 19–20).

**Checked (13 Dec 2026).**
- Mobile `tsc` and ESLint are clean on the changed files. API `tsc` is clean.
- The API's `test/paper-library.test.ts` could not run: its database login failed, which is unrelated to this change.
- Web app in headless Chrome at 360, 390 and 412 px, light and dark, English and Bangla UI, against the dev API:
  - InstructGPT opens on Video;
  - Summary has the five sections, all open, with no sideways overflow;
  - with two test comments posted as `learner1`, the panel showed both with Reply, and the composer opened the discussion screen. The comments were removed afterwards;
  - "Read the summary" switches the tab;
  - Connections is as before;
  - ResNet still shows Summary \| Connections \| Discussion and the 11-part tree;
  - no console errors.

**Still to check on a phone:**
- TalkBack: charts announce each bar, and table rows read as one line;
- the PDF page links;
- font scale 1.3 and above.

**To extend to the other 19 papers:** write a brief per paper, starting from the paper itself, not the card, and add it to `PAPER_BRIEFS`. When all 20 have one, delete §20's tree, the part window and View all, then decide what the API seed and search should read.

### 27.1 Second pass: less text, one yellow, layered 3D, display headings, motion everywhere (13 Dec 2026)

The owner rejected the first brief: "unreadable", "overcrowded", "AI slop", boring for a beginner. The overall layout was kept. Each point they raised, and what changed (also saved as standing rules for every future brief):

| # | Owner's point | Change |
| --- | --- | --- |
| 1 | Far too much text, too many lines, congested | Every point is one short line. Removed: the stat tiles, the step table (it repeated the flow), the takeaway paragraphs under charts, the section leads and the long mono kickers. The prose is now **223 words**, counting statements, questions, steps, spec rows, findings and points; it was about 460 before. |
| 2 | 3D far too weak; more shadow, more 3D | A new `Slab` (`brief/parts.tsx`) has two solid layers:<ul><li>the front face has a 2 dp ink rim and a 6 dp ink ledge;</li><li>a deeper yellow back layer with an ink rim sits 7 dp right and down;</li><li>one soft drop shadow (`boxShadow`) sits under the stack.</li></ul>This applies to the brief only; `ui/Raised.tsx` is unchanged. |
| 3 | One colour, no random colours, no white on white | New `brief*` tokens (`theme/tokens.ts`, light and dark) give one pale yellow family, used at different strengths:<ul><li>`briefFace`: the card face;</li><li>`briefBand`: the heading band;</li><li>`briefDeep`: the research-questions panel and the rules;</li><li>`briefWell`: the sunken figure panels;</li><li>`briefBack`: the back layer and the quiet bars.</li></ul>Text is ink. Inside the brief there is no teal and no grey head. Chart emphasis is ink. Contrast: ink on the face is 15.9:1, secondary text 7.4:1; in dark, snow on the face is 13:1. The yellow is kept a clear yellow, not cream (§19's no-beige rule stands). |
| 4 | Problem & Research Questions: only two parts, real questions | **Problem:** three short sentences (the problem, the gap, the key idea). **Research questions:** a separate panel in the deeper yellow with an ink rim, "Q1–Q3" in the heading face, each question ending in "?". The paper states no formal RQs; the three are its stated aims and its evaluations (Abstract, §1, §4) put as questions. The deleted blocks: "Why it matters", "What was missing" and "What the authors set out to do". |
| 5 | Headings: no numbers, no subtitle, centred, an artistic font, all five | The section name only, centred on the yellow band. It is set in **Unbounded Bold** (Bangla: **Galada**), with a hard 2 dp emboss under the letters (`SlabTitle`). The Video and Discussion slabs use the same heading. Fonts: `@expo-google-fonts/unbounded` and `@expo-google-fonts/galada`, loaded with the other fonts (`theme/fonts.ts`, `displayFamily`). |
| 6 | How It Works too textual; "from GPT-3 to …" not needed | The flow lost its title and its from/to end nodes. It is three steps, each with a title, one line and its prompt count. |
| 7 | "What's new" → contribution, in plain words | The label is **Contribution**, in one line. The only terms kept are reward model, reinforcement learning and RLHF; PPO, PPO-ptx and the KL penalty are gone. |
| 8 | Data & Experiments: proper terms, less congestion | A spec list (`facts` block) with one line each for **Data source**, **Labellers**, **Models**, **Baselines** and **Evaluation**. Then one chart, **Prompt types**: 5 bars plus "5 other types" at 15.7%, the sum of Table 1's last five rows. |
| 9 | Key Results unreadable | One chart: the win rate against the four baselines, with a labelled 50% tie line and no paragraph. Then four findings, each a figure plus one line: 100×; ÷2 (41% → 21%); ≈25%; the alignment tax. The made-up-facts chart became the ÷2 line. |
| 10 | Limitations unreadable | **Limitations:** three one-liners. **Future work:** three one-liners. One small source link beside each label. |
| 11 | Discussion jumps; animate every transition | See Motion, below. |
| 12 | Remove "every number was checked" and other extra lines | Removed: the checked caption, the English-only note, "lower is better", "Stated by the authors" and every "Redrawn from …" line. Attribution is now a small link in each figure's corner ("Table 1 · p. 6 ↗"). |

**Motion.** All of it is Reanimated, honours the system's reduce-motion setting, and lasts 300 ms or less, with no bounce.
- **Tab change** (`brief/useTabSwap.ts`, brief papers only): the underline moves at once. The current content fades and slides 28 dp away (140 ms), then the new content slides in from the side you travelled to (240 ms). "Read the summary" also scrolls back to the tabs.
- **Summary:** the slabs rise in one after another, 60 ms apart. Bars grow from the left.
- **Discussion:**
  - The composer, Reply and "See all" open the thread in `CommentsSheet`. It now takes any `Thread`; reels pass a post thread and behave as before. The sheet slides up over the page with a scrim fade and slides down on close or on a drag.
  - On web, the old route push had no animation at all, which was the jump the owner saw.
  - The preview rows fade in and out, the skeleton fades away, and the panel's height glides.

**Content model changes** (`briefs/types.ts`):
- `BriefSection` lost `lead`.
- The block kinds are now `text`, `questions`, `flow` (no title, from or to), `facts`, `bars` (no takeaway and no lower-is-better flag), `findings` (a value and one line) and `points` (one-line strings).
- `contrast`, `goals`, `stats`, `table` and `note` were deleted; no other paper used them.
- `checkedOn` and `checkedAgainst` stay as editor metadata and are not shown.
- i18n: added `brief.source`, `brief.videoHeading` and `brief.comingSoon`. Removed the eleven `brief.*` keys that are no longer used.

**Content check (second pass).** Each number and page was checked again in the PDF:
- p. 3: 1.3B vs 175B; 41% → 21%; "when prompted to be respectful".
- p. 2: held-out customers.
- p. 4: "a direct application of RLHF to … a broad distribution of language tasks" (§2).
- Data source §3.2 (p. 6); about 40 contractors §3.4 (p. 7); models §3.5 (p. 8); baselines and evaluation §3.6 (p. 9).
- 85 ± 3 and 71 ± 4 (§4.1, p. 11); FLAN 78 ± 4 and T0 79 ± 4 (§4.1, p. 13).
- Table 1 (p. 6); Table 6 (p. 33); §5.3 and §5.4 (pp. 19–20).

**Checked (second pass).**
- Mobile `tsc` and ESLint are clean on the changed files; API `tsc` is clean.
- In the web app at 360, 390 and 412 px, in light, dark and the Bangla UI: no sideways overflow and no console errors.
- Frame captures prove the tab swap, the sheet opening and the sheet closing (see `motion-*.png` in `docs/screenshots/paper-brief/`).
- The panel showed two test comments posted as `learner1`; they were removed afterwards.
- ResNet is unchanged: Summary | Connections | Discussion, with the tree.
- The reel comments sheet was only typechecked after its prop change, not opened in the app.

**Dark theme, corrected (13 Dec 2026).** The owner rejected the dark cards: "low opacity yellow over black … just not working".
- Light theme is unchanged ("perfect").
- In dark, each card is now **solid**:
  - a white face, a solid yellow rim, a 6 dp ledge and heading band (`#E2B45A`), and a deeper yellow back layer (`#A87F30`);
  - inside, everything is drawn in the light palette, so text is ink on white (17.7:1).
- How it works: `Slab` wraps the card's content in `ThemeScope` (`theme/theme.tsx`) with `briefInsideDark` (`theme/tokens.ts`).
- No brief colour is see-through in either theme.
- The composer row and the video's status line are their own components, so they read the card's palette.
- Screenshots: `video-390-dark.png`, `summary-390-dark-full.png`.

## 28. The reading tracker is removed from the app (13 Dec 2026)

The owner: "Remove this mark read button and the mechanism behind it completely. We don't need that now." The tracker meant Mark read plus three reading steps (Explored → Studied → Reproduced).

**Removed from the app (V1):**
- **Paper page:**
  - the Mark read / step button in the bottom bar, where Open paper now spans the full width;
  - the "Your reading" stepper sheet (`ReadingSheet.tsx`, deleted).
- **Rows and pages:**
  - the step dots and step label on paper rows (`ReadingDots.tsx`, deleted);
  - the Library's month and all-time stats and its "Read" tab: Library is now Saved | My trails;
  - the reading stats on a profile's Research tab;
  - the "This month: N explored" row on Research home.
- **Client hooks:** `useMarkRead`, `useSetStep`, `useReadingStats`, `useUserReading`, and `useMyPapers('read')`.
- **Strings:** the 19 i18n keys that are no longer used.

**Kept, on purpose:**
- **The private note:** it shared the stepper's sheet. It now has its own sheet (`NoteSheet.tsx`), opened from the paper's options menu as "Private note".
- **The API and the data:** the `reading_passes` table, `/papers/:id/mark-read`, `/reading`, `/note`, `/me/reading/stats` and `/users/:id/reading`. Removing them would mean a destructive migration that deletes users' notes and progress. V2's paper page (`features/research-v2`) also still sets a reading status (Start reading / Completed) and saves the note through these endpoints.
- **Paper data fields:** `my_step` and `my_reading` stay in the paper data the app receives.

**Later:** if reading progress is gone for good, retire V2's status chips, then the endpoints, then the table in a migration (in that order). Keep the note column, or move it out first.

## 29. The InstructGPT video, and our own full screen (13 Dec 2026)

- **Video tab:** `brief/VideoTab.tsx` plays the card's explainer (Prototype 2 notes §2.23) in the lesson player, framed in the card's ink rim. The play button and progress bar are brief yellow with ink glyphs, through `LessonVideo`'s new `tint` prop.
  - The heading is "Quick Overview": the owner found "Explainer Video" too obvious, and wanted no Bangla version.
  - With no video, the old "coming soon" card shows.
  - `usePaperDetail` takes each card's `explainer` from the server, since the bundled library has no media.
- **Full screen is ours, not the system player's.** The owner's complaints about the system player:
  - it had no volume slider, only mute;
  - its ⋮ menu (Download, Playback speed) did not close on a tap outside.
- **How full screen works now:** `LessonVideo` opens a black modal with the same player and the same controls (seek, ±10 s, volume slider, speed, exit). On web it also asks the browser for full screen; Esc leaves both. The system controls and the download menu are never shown, in lessons too.
- **Web workaround:** each view is its own `<video>`. Removing one fires a pause that expo-video passes to the others, so the place and play state are carried over and play resumes 250 ms after the switch.
- **Known gap (closed in §38):** the app is locked to portrait, so a landscape lesson video plays letterboxed in full screen. The modal allows landscape, but the app does not rotate.


## 30. The brief's discussion is a comment section, not a sixth card (13 Dec 2026)

- **Owner:** the Discussion looked almost exactly like the five paper sections, but it is comments, so it should be "a totally different thing". It should not be a floating 3D box. It should "span the entire screen, like a comment section works". Its position, after the Summary, stays.
- **Now:** `brief/DiscussionPanel.tsx` is a flat, full-width block on the plain page surface (white; `surface` in dark), separated from the yellow slabs by a hairline across the screen. It has none of the brief's yellow, rim, back layer, ledge or display font.
  - **Heading:** the app's own type, left-aligned: "Discussion" (`headline`), then the count in tertiary grey.
  - **Composer:** your avatar and a soft grey pill (`elevated`, no border) that opens the thread sheet with the keyboard up.
  - **Rows:** the three newest comments are the same `CommentRow` used everywhere else, already laid out edge to edge.
  - **"See all N comments":** a full-width row with a chevron, above a hairline.
- **Kept:** the data, Reply, the long-press menu, the thread sheet, and the row and height animations. The whole block still rises in after the five slabs.
- `PaperScreen` now renders the panel outside the padded `briefPage`, so it can span the full width. A `maxTextWidth` column keeps it readable on tablets.
- **Screenshots:** `docs/screenshots/paper-brief/summary-390-full.png`, `summary-390-dark-full.png`, `summary-390-bangla-ui.png`.

## 31. The brief's header and tabs, to the owner's layout (13 Dec 2026)

- **Owner:** sent a layout mock (later changes on the same day are folded in below) of the paper header: area and venue, the title, "Long Ouyang et al. ⌄ · OpenAI", then the arXiv id on the left and a small "Before you read 1/2 ›" button on the right. Under it, tabs with an icon over each label, the selected one a filled teal pill. The owner said it is a layout to be sized for the app, with buttons removed or changed as needed.
- **Now:** for brief papers, `brief/BriefHeader.tsx` draws the header (`BriefHero`) and the tabs (`BriefTabs`).
  - **Title:** the app's sans `headline` (20/26 bold), not the serif `paperTitle`, taking the row's free width.
  - **"Before you read":** a raised square tile (92 dp) to the right of the title, black and white only (owner): a white face on a solid 2 dp ink rim and ink ledge, the book in a round ink badge, and the bold label under it (up to two lines). The dark theme inverts the same two colours. The `n/total` count it had at first was removed at the owner's request. The separate "Before you read" card below the header is gone.
  - **No authors and no arXiv id.** The mock had "Long Ouyang et al. ⌄ · OpenAI" and the arXiv id; the owner then asked for both to go. The brief's short-lived `affiliation` field went with them.
  - **Removed from the header:** the Abstract page, PDF and Code link row. "Open paper" (the bottom bar) still opens the abstract page. PDF and Code moved into the ⋯ menu, for brief papers only. The citation and upvote line is gone too; those numbers still show in the library and paper lists.
  - **Tabs:**
    - Video, Summary and Connections, with the icons PlayCircle, TextAlignLeft and TreeStructure, in equal widths;
    - the selected tab is the accent on a 4 dp `accentEdge` ledge, like the primary button, with `onAccent` text;
    - the tabs sit on a soft grey track (`elevated`, 1 dp `border`, radius 12), and the unselected icons and labels are full ink, bold icons and semibold labels. The owner found the all-white bar washed the labels out;
    - the pill slides to the picked tab (`motion.screen`, ease-out; it jumps under reduce motion) and still sticks to the top while scrolling.
- **Other papers:** unchanged (the original spec keeps them as they are). They keep the serif title, the link row, the "Before you read" card and the underline tabs. To use this header for every paper, render `BriefHero`/`BriefTabs` outside the `brief` check and give the card tabs icons.
- **Screenshots:** `docs/screenshots/paper-brief/header-390.png`, `header-390-dark.png`, `header-360-bangla-ui.png`.

## 32. "Before you read": no footer, and a slide on web (13 Dec 2026)

- **Footer removed (owner):** the "Skip and open paper" / "Open paper" bar at the bottom of `LearnFirstScreen` is gone, along with its `lf.skipOpen` string. The paper page's own bottom bar opens the paper.
- **The slide:** first done for this one page with a web-only hook. Replaced the next day by the app-wide stack change in §33, which also animates the browser's Back.

## 33. Smooth transitions everywhere, both ways (14 Dec 2026)

**Owner:** every button, scroll, page change and page back should be smooth, and going back must animate as well as going in. The scope is Home, Reels, Research (V1), Profile and everything under it (settings, aliases, XP), and Learn. Explore and the V2 research screens are out of scope.

| Where | Before | Now |
|---|---|---|
| **Every page push and pop, on web** | The web build used the native stack, which has no transitions: pages appeared and vanished. | `shell/AppStack.tsx`: the JavaScript stack (`expo-router/js-stack`) on web, the native stack on iOS and Android. Both animate in and out. One `stackOptions({ animation, presentation, background, gestureEnabled })` call serves both. The root stack, every tab's `TabStack` and the create flow use it. On web this covers the header's back arrow, `router.back()` and the browser's Back. Web has no full-screen modal, so it becomes a card that rises from the bottom. The one-off `useWebSlide` from §32 is gone. |
| **Bottom tabs** | Instant switch. | `animation: 'shift'`: the new tab slides in a little from its side while the old fades. Explore keeps `none`. |
| **Tabs inside a page** | The content swapped instantly. | `ui/TabSwap.tsx`: `TabSwap` (the content slides and fades in from the side you moved towards, so going back to an earlier tab comes in from the left) and `useShowMotion` for panes that stay mounted while hidden. Used in Learn (Courses / External / Concepts), the Research tab (Papers / Roadmaps), Library (Saved / My trails, with the tabs now fixed above the list so the underline slides) and Profile (Posts / Research; post tiles fade in as they mount). Every paper page's tabs now use the brief's out-and-in slide (`useTabSwap`, enabled for all papers). |
| **Sheets and dialogs** | They animated open but vanished on close. | `ui/usePresence.ts` keeps an overlay mounted until its exit finishes. `useSheetMotion`: the scrim fades and the sheet slides by its own height, both ways. `useDialogMotion`: the scrim fades and the card fades and scales from 94%. Used in `BottomSheet` (so every sheet: note, add to trail, interests, alias, concepts, follow requests, area filter, create menu), the ⋯ `ActionSheet` (and every `confirm`), the paper's `PartDialog` and `LevelUpCelebration`. |
| **Buttons** | Press states snapped. | `Tap` dims through Reanimated on every platform: 70 ms in, 220 ms out. It multiplies any opacity the caller set. On web, `ui/webMotion.ts` adds a CSS transition to raised buttons sinking into their ledge (`Button`, `RaisedTap`) and to row fills (`Tap feedback="fill"`). |
| **Show and hide** | Content jumped open and shut. | `ui/Reveal.tsx`: `Reveal` grows by height and fades, and shrinks back the same way. It is used for comment replies and practice "View answers". `SmoothHeight` glides to a new height and is used for the "… more" captions (feed, reels) and the clamped descriptions (course, outside course, topic, paper authors). |
| **Scrolling** | Two content-changing jumps. | The paper header's title fades as it comes and goes with the scroll (`ScreenHeader`). Practice scrolls up smoothly to the next question, which slides in from the right. Every other programmatic scroll was already animated. |

**Already smooth, unchanged:** the comments sheet, toasts, the achievement toast, the Research search opening in place, segmented controls, the paper brief's tab slide, the video player's full screen (an RN `Modal` with `fade`).

**Not done:**
- A screen's first load still swaps its skeleton for the content without a crossfade.
- On phones, row fill and ledge presses stay instant, as the platforms' own controls are.

Reduce motion turns every one of these into a plain switch.

## 34. Dark mode in pure black, and the course page in the paper page's language (14 Dec 2026)

**Dark mode (owner):** the ink page (`#151820`) and slate cards read navy. The owner wants a pure black dark mode like X's "Lights out" and Instagram's, with the white text standing out. The page is now `#000000`, cards and sheets are `#0F0F0F`, pressed states and skeletons are `#1F1F1F`, borders are X's greys (`#2F3336` / `#202327`) and the ledge is `#3A3D41`. Text is `#F7F9F9`, and the greys under it are neutral (secondary 9.5:1 and tertiary 6.0:1 on the page). Text on teal and yellow fills is black, and the ink control face is a neutral charcoal. The native root window is black (`app.json`). The splash, loader and app icon keep the ink, because the logo art has it baked in; making those black needs the art re-exported. Values are in `docs/project-context.md`.

**The course page (owner):** "the research tab's paper view is easy to read and simple, and everything stands out; the course page is not." Keep the course's structure (chapters of three steps, a quiz each) and give it the paper page's look.

| Part | Before | Now |
|---|---|---|
| **Head** | The area's colour as a gradient fading into the page under a plain header; a serif title; a bare bar. | One solid block in the area's wash that carries on from the header (`ScreenHeader tint`), on a 4 dp ledge of its colour, as on the paper page. The area tag (glyph and name, like the paper's), the title in the sans `headline`, the description at 2 lines (tap for more), then progress and XP on a raised tile: a white face on a 2 dp ink rim and ledge, like "Before you read". |
| **Chapters** | Full-width sheets whose heads faded from the area colour; a tick on the rail. | One raised card per chapter on the page (`JourneyCard`, `journey.tsx`), with the paper brief's layered depth in the chapter's area colour: a 2 dp rim, a 5 dp ledge and a solid back layer 6 dp down and right. The card is headed by a band (`ChapterBand`): "CHAPTER 2" in mono caps, then the concept's name centred in the display face with a hard coloured emboss. A teal check sits in the corner once the chapter's steps are done and its quiz is passed. The cards rise in one after another. |
| **Rows** | The current step and the next quiz were washed teal and pale yellow, which read murky, worst in dark. | No row washes. Done steps step back to secondary text. The current step keeps its outlined play marker and gets a small raised teal arrow button on the right. A quiz or exam that comes next gets a filled yellow marker. |
| **Exam** | The last row of the last chapter's sheet, with a rail line from nowhere. | Its own card, rimmed in Practice's yellow, with no rail. |
| **Bottom bar** | The lesson's kind, number and title beside a Start button. | One full-width button, "Start lesson 1" / "Continue lesson 3", like "Open paper". The step it opens is the one marked on its card. The quiz-first, exam and practice endings are unchanged. |

**The concept (topic) page, the same day (owner: "do the same for the topic page"):** the same head (`JourneyHero`, shared with the course page). Its lessons sit on one layered card in the area's colour, under a "Lessons" band, numbered on a rail in their order (`LessonStop`; a concept has no progress to show, so the marker is the number). Its exams sit on a card rimmed in Practice's yellow under a "Concept exams" band. The bottom bar starts lesson 1, with Practise beside it when the concept has questions. The layered card and its band moved to `ui/LayerCard.tsx` (`LayerCard`, `CardBand`), which the roadmap card below also uses.

**Not done:** the outside-course page keeps its own layout.

## 35. Trails removed; the Roadmaps pane starts on the ring (14 Dec 2026)

**Owner:** the Trails button's purpose was unclear and the feature was redundant: "we don't need trails for now; remove the mechanism and the UI." The Roadmaps pane should start on the 3D hologram, with no headings or hints above it, and with a small Library button on the hologram stage. The block under the ring (the field's name, description and glyph) should keep only the progress bar and "1 of 5 read". Everything should take the paper and course pages' look.

| Part | Now |
|---|---|
| **Trails, in the app** | Removed: the Trails list, a trail's page, the trail editor, "Add to a trail" in a paper's ⋯ menu, the Library's "My trails" tab, the profile's Research tab (it showed only published trails; the profile now shows its posts directly), their routes, links and deep links, API hooks, types, query keys, and 61 strings in each language. |
| **Roadmaps pane** | Starts on the ring. The Library block (up next, pick your fields, start a roadmap), the Trails button, the "Roadmaps" heading and the swipe hint are gone. A small raised Library button (white face, ink rim and ledge, like "Before you read") sits in the stage's top-right corner (`HoloRing corner`); the ring's caption moved down 6 dp to clear it. |
| **The roadmap** | One layered card in the field's colour (`LayerCard`): its band holds only the progress bar and "1 of 5 read", and the papers follow on the rail, their step numbers now squares like a course step's. Same on the Roadmaps screen. |
| **Library** | Saved papers only, no tabs. |

**Kept on purpose:**
- **The API's trails module and tables.** `apps/api/src/modules/trails` and its tables stay, unused by the app. The owner said "for now", and dropping the tables would delete users' trails for good. If trails won't come back, a follow-up removes the module, its moderation and report hooks, its seed data, and the tables in one migration.
- **Research V2's mock trails** (`features/research-v2`, behind the V1/V2 switch). They are a separate prototype on mock data, out of scope like the rest of V2.

## 36. three's CommonJS entry crashed the Android app (14 Dec 2026)

**Symptom:** on Android (Expo Go), opening the app threw `TypeError: undefined is not a function` at `process.emitWarning` in `three/build/three.cjs`. The chain was the Library route → `ResearchHome` → `HoloRing` → `holo/fiber.native.ts` → `@react-three/fiber/native`. Because that module threw while loading, Expo Router also warned that `library.tsx`, `paper-search.tsx` and `research.tsx` had no default export. Those routes were fine; the crash stopped them loading.

**Cause:** three 0.187 is ESM-only. Its CommonJS entry, which Metro serves for `require('three')`, is now a shim that calls Node's `process.emitWarning` and then re-exports the ES module. React Native's `process` has no `emitWarning`. React Three Fiber's native build uses `require('three')`, so it hit the shim. Our own `import * as THREE from 'three'` was already getting the ES module.

**Fix:** `apps/mobile/metro.config.js` (new) resolves every request for `three` straight to `build/three.module.js`. That leaves one copy of three and no Node-only call. A dev Android export was checked: `three.module.js` and `three.core.js` are in the bundle, and the CJS shim is not.

**Follow-up:** drop the redirect once React Three Fiber's native build imports three as ESM. Check this when upgrading `@react-three/fiber`.

## 37. Solid colour blocks everywhere: no washes, no see-through fills (14 Dec 2026)

**Owner, on the course page's chapter cards:** the area-coloured 3D boxes read as glassmorphism with accent borders: "the semi-solid outer dark green and then low opacity green". The paper brief's pure yellow cards are right. The owner wants a solid colour, especially in the band behind a card's title, everywhere the pattern appears (courses, concepts, roadmaps, research, in every area colour).

**Cause:** one helper drew the pattern everywhere. `useWashBlock` gave a 24% mix of the area colour for the face and a 55% mix for the rim, ledge and back layer, so the face was a pale tint and the rim a muted mid-tone. Separately, `ui/Wash.tsx` laid a 13–20% opacity gradient, fading to nothing, over course, concept, paper and summary cards.

**Now (light / dark):**

| Part | Light | Dark |
|---|---|---|
| `face`: bands, heroes, headline blocks, text-post tiles | colour at 55% on white (ink on it ≥ 7.6:1) | colour at 40% on the surface, a deep solid tone (white text ≥ 7:1) |
| `edge`: rim and ledge | deep shade: 60% colour, 40% ink | the full colour, bright on black, like the brief's yellow rim |
| `back`: a layered card's offset layer | the full colour, with the rim around it, as the brief's back layer | colour at 60% on black |
| `ink`: coloured words on the face (kicker, part number, "Learning area") | 40% colour, 60% ink (≥ 4.7:1) | colour at 50% on white (≥ 5.5:1) |
| `soft`: secondary text on the face, in place of textSecondary/textTertiary (which drop below 4.5:1 on the stronger fills) | ≥ 5:1 | ≥ 5.2:1 |
| `emboss`: the hard shadow under a band's display title | white, as the brief's | black |

All values were checked for the five areas, the two extra colours, the neutral grey and the practice yellow.

- **`theme/area.ts`:** `useWashBlock` is replaced by `useColorBlock`, which returns `{ face, edge, back, ink, soft, emboss }`. `useWash` (unused) and `useLedgeOf` are removed. `useTextPostPaint` uses the new face and ink.
- **`ui/LayerCard.tsx`:** `LayerCard` and `CardBand` take `paint` (a `ColorBlock`). The back layer is the full colour with a rim, built like the brief's `Slab`. The kicker ("CHAPTER 2") is in `soft`, and the title emboss is white in light.
- **Callers:**
  - the course page: hero, chapter cards, and the exam card in the practice yellow's block;
  - the concept page: hero, Lessons card, lesson-number markers in `ink`, and Concept exams;
  - the roadmap card: its progress bar now fills in `edge`;
  - the paper page: the hero and `BriefHero`, with venue, authors and metrics in `soft`;
  - Explore's area spotlight: the corner glyph is now solid, with no opacity, and the description is narrowed to 72% to clear it;
  - the summary's part dialog head: ticks are solid (done `edge`, current ink, the rest the surface) instead of a 0.55 opacity;
  - the summary's headline block and tree leaves;
  - feed text posts and grid tiles.
- **`ui/Wash.tsx` is replaced by `ui/ColorCap.tsx`:** a solid 6 dp cap of the area's full colour across the top of course and concept rows, paper cards, Explore's concept cards, the exam's source link, the outside-course head, and the summary's part heads. Card text stays on white, so no text tones changed there.
- **Quiz:** the correct option, the short answer and the "Correct" verdict no longer sit on `accentWash`, which is a 16% rgba in dark. They are a white face on the solid teal rim.

**Not changed:**
- `accentWash`, `highlightWash` and area `tint` on small things: chips and tags (`Bits.Tag`), selected rows in sheets, an unread notification row, search-match highlights. These are flat selection states, not 3D blocks.
- The dark-theme rgba values of those tokens. A follow-up should make them opaque if the owner flags them.
- Research V2 (`features/research-v2`, the mock prototype) only got the renames. Its text tones on faces were not re-checked.

## 38. Full-screen video turns with the phone (14 Dec 2026)

Closes the §29 gap. The app stays portrait everywhere. Only a full-screen video (`LessonVideo`, so lessons and the paper brief's Video tab) frees the rotation.

- **Behaviour:** in full screen, with the phone's auto-rotate on, turning the phone turns the video. A landscape lesson fills the turned screen. A portrait one turns too and plays pillarboxed (`contain`, nothing cropped). With auto-rotate off, nothing turns. Leaving full screen (button, Android Back, or leaving the lesson while full screen) puts portrait back, even if the phone is still sideways.
- **How:** `expo-screen-orientation` (new native module, so it needs a new dev build). Entering full screen calls `lockAsync(OrientationLock.DEFAULT)`, and the effect's cleanup calls `lockAsync(PORTRAIT_UP)`.
  - Why `DEFAULT` and not `ALL`: on Android `DEFAULT` is `SCREEN_ORIENTATION_UNSPECIFIED`, which obeys the auto-rotate switch. `ALL` is `FULL_SENSOR`, which ignores it. On iOS `DEFAULT` is all but upside down, and the Control Centre rotation lock still applies.
- **Config:** app.json `orientation` is now `"default"`, because iOS can only rotate into orientations listed in Info.plist. The `expo-screen-orientation` plugin's `initialOrientation: "PORTRAIT_UP"` keeps iOS portrait from launch.
  - On Android, `"default"` would let the launch and splash screen start sideways. So `app.config.ts` has a small `withPortraitAndroid` plugin that pins the main activity to `portrait`, and the run-time lock overrides it.
  - Checked with `expo config --type introspect`: the manifest has `screenOrientation="portrait"`, Info.plist lists all four orientations, and `EXDefaultScreenOrientationMask` is Portrait.
- **Web:** no change. A mobile browser turns the page itself, and the full-screen layout reads the window size, so it re-lays out.
- **Not changed:** the reels feed and the single-reel viewer stay portrait. Reels are vertical, and those screens have no full-screen mode.
- **Follow-up to watch:** on iPad (iPhone compatibility mode, `supportsTablet` is not set) and on Android 16+ large screens, the system may ignore orientation locks. Phones are the target, so this is accepted for now.

## 39. A second paper with a brief: student dropout prediction (14 Dec 2026)

The owner asked for a second brief paper, built exactly like InstructGPT's (§27–§31), video still to come. The paper: Dermol and Skrbinjek, "Predicting student dropout in higher education using Random Forest and survival analysis", *Discover Education* 5:655 (2026), CC BY-NC-ND 4.0.

Files:
- **Library paper:** `packages/shared/src/papers/studentdropout.ts` (key `studentdropout`, id `f1f0684a-179a-4c49-9214-429e91782ca6`, ML fundamentals), with its whole 11-part card and four figures described in words. Added to `PAPER_LIBRARY` after DQN.
- **Brief:** `packages/shared/src/papers/briefs/studentdropout.ts`, added to `PAPER_BRIEFS`. The page, blocks and tabs are InstructGPT's, unchanged. No UI code changed.
- **Editorial:** a `CATALOG` entry in `research-v2/mock/catalog.ts`.
- **Seed:** Learn first (Overfitting and regularisation), and two lineage edges: it cites Random Forests (supporting, influential) and XGBoost (background). It also cites GPT-3 (ref. 10), but only in passing, so that edge is left out. Roadmaps are unchanged.
- **Test:** `apps/api/test/paper-library.test.ts` now expects 21 papers, five in ML fundamentals.

| Decision | Why | Consequence / later |
| --- | --- | --- |
| **Five papers in ML fundamentals.** The "four per area" rule has one exception | The owner placed the paper in machine learning, and dropping a paper was not asked for | The filter sheet and roadmaps show one more ML paper. Revisit when the library grows towards ~50 |
| **The owner's draft (ChatGPT) was rechecked line by line against the PDF.** Kept: its three research questions (the paper states them, §2.4), the accuracy chart, the limits and future work. Changed: "96.1%" for AUC (AUC is not a percentage), the 4-step flow worded for a beginner, and facts trimmed to InstructGPT's five labels | The same accuracy bar as InstructGPT: every number has a page | `checkedOn` 2026-12-14, against the published version |
| **A data chart drawn from counts.** "Students in the data": 60.9% dropout, 39.1% no dropout, computed from Table 1's 843 and 542 of 1,385 | InstructGPT's Data section has a chart, and the split is the one share this paper gives. The paper prints the counts, not the shares, so the comment in the brief says so | None |
| **The paper's own inconsistencies are worked around, not repeated.** Table 1's percentages don't match its counts (42/542 is 7.7%, not 9.3%); Table 2 computes accuracy as 92.2% and F1 as 93.5%, against 88.6% and 88.5% everywhere else; §3.2 says 8 features but lists 9 | The brief uses only the figures that agree across the abstract, §4, Table 3 and the conclusion (accuracy 88.6%, AUC 0.961) and Table 1's counts, which add up. It gives no feature count | If a corrected version is published, recheck these |
| **Video: in (14 Dec 2026).** The owner's explainer is `apps/api/demo/explainers/studentdropout-explainer.mp4` (H.264/AAC, 1:54.5, 48 MB, `moov` at the front so it streams), listed in `manifest.json` and seeded like InstructGPT's (Prototype 2 notes §2.23). The brief's `video` block stays as the fallback for a database without it | The owner made it separately with the video prompt | — |
| **This video is landscape (1920×1080), and the poster in the player is a frame from it.** The player takes its shape from the video (16:9 here, 9:16 for InstructGPT). The owner's poster is portrait (1080×1920) and the player draws its poster with `contain`, so it would sit in a thin strip with wide bars. The in-player poster is therefore `studentdropout-explainer-poster.png`, the frame at 0:07, which shows the poster's own scene (enrolment form, Who? When?, the clock) in 16:9. The owner's portrait poster is kept beside it as `studentdropout-explainer-cover.png` | The poster should fill the frame and match the first moment of the video | The portrait cover is not used yet; it fits a vertical share card or a reel thumbnail. Later explainers should agree on one shape (the video prompt asks for 1080×1920) |

## 40. Dark mode: no glass either (14 Dec 2026)

**Owner, with a dark screenshot of the Research tab's roadmap card:** the "neon glassmorphism" was fixed in light (§37) but not in dark. The same semi-see-through green, yellow, blue and red was still there, on every tab and sub-tab.

**Cause:** §37 changed the light recipe and kept a separate dark one.
- `face` was the colour at 40% over black: a deep, dimmed tone, such as the navy band on the LLMs roadmap.
- `edge` was the full bright colour, which glowed around it.
- The layered card's body was the black surface, so each card read as a dark glass pane in a neon frame.
- §37 also left every dark wash token see-through: the area `tint` (16–18%), `accentWash`, `highlightWash` and `practiceWash`. That gave muddy chips such as "LLMs", "Transformers" and "Next".

**Now: a coloured block is drawn the same in both themes,** as the paper brief already was (a solid white card with a solid yellow band on the black page).

| Part | What changed |
|---|---|
| `useColorBlock` (`theme/area.ts`) | One recipe for both themes, built in dark from the colour's light twin (`lightTwin` in `tokens.ts`): face 55% on white, deep-shade rim, full-colour back. Adds `text`, the words on the face |
| `BlockScope` (`theme/theme.tsx`) | Renders its subtree in the light palette in dark, and does nothing in light. Everything on a block is inside one, so its text, rows, chips and progress tiles read as in light. Hooks read the scope only below it, so each block's body is its own component |
| Blocks scoped | `LayerCard` (course chapters, concept Lessons and exams, roadmap card), `JourneyHero` (course and concept heads, with the course progress tile now its own component), the paper hero (`PaperHero`), `BriefHero`, Explore's area spotlight, the roadmap band's progress, and Research V2's trail card, featured hero, domain tile and selected domain option |
| Inline faces | The summary part dialog head, headline block and tree leaves, and text posts (feed and grid), set `paint.text`. The tinted `ScreenHeader`s (course, concept, paper) take `fg: paint.text` |
| Status bar | A tinted `ScreenHeader` sets its own status bar style from its colour, so the clock is dark over a light head in the dark theme |
| `Tag` (`ui/Bits.tsx`) | In dark, an area, accent or highlight badge is the solid colour with black or white text, whichever reads better (`readableOn`). Light is unchanged |
| Dark tokens | Area `tint` = the solid itself. `accentWash`, `highlightWash` and `practiceWash` = `#1F1F1F` (solid grey: a selected filter row, an unread notification, a search match, a picked quiz box). No dark token is rgba now except scrims and shadows over media |
| Small fixes | The upload bar's half-opacity mint while processing is the solid accent edge. Text-post quote, glyph and topic no longer fade |

- **Checked:** headless Chrome at 390 px in dark, on the course page, concept page, paper (card and brief), Explore, Research, Home and Learn. Light was re-shot on the concept page and Research, and is unchanged. The roadmap card is the same `LayerCard` as the concept page's. The ring above it needs WebGL, which headless Chrome lacked, so it was not shot.
- **Not changed:** scrims over video and pictures (reels, viewer, lesson player), the hologram's additive glow (light, not a fill), disabled-state opacity and the sheet grip.

## 41. Dark cards are black, and one file holds every area colour (14 Dec 2026)

**Owner, 14 Dec 2026, on §40's dark course and roadmap cards:** "Don't make it white… it just defeats the whole idea of dark mode. Keep the solidity, no transparency at the heading. But the thing you made white, you reverse that." White text on black should stand out, Twitter-style. The two brief papers (InstructGPT, student dropout) stay exactly as they are.

**Then:** the layered card is reused on almost every page (chapters, exams, a concept's lessons, roadmaps), at any length. Put it in one reusable component, and put every colour in one file, light and dark, per area, so colours can be tried by changing that file alone.

| What | Decision |
|---|---|
| Card body in dark | The page's surface, `#0F0F0F`, with the dark palette's white text (`#F7F9F9`, 18:1, brighter than X's `#E7E9EA`). The band, rim, ledge and back layer stay the same solid colours as in light |
| White on a coloured head | The area pill (`HeroAreaPill`, `features/fields.tsx`), the course progress tile, Explore's two spotlight buttons, badges on Research's hero and trail cards, and the roadmap band's empty track take the page's theme. That makes them black with white words in dark. `PageScope` and `usePageColors` in `theme/theme.tsx` |
| Unchosen domain option (filter sheet) | It was drawn white in dark. Now only a chosen option is a coloured face |
| **One colour file** | `apps/mobile/src/theme/areaColors.ts`. For each of the five areas, the two extra cycle colours and the neutral grey, it holds a `light` and a `dark` look, each with the chip colours (`solid`, `on`, `tint`, `ink`) and the `block` (face, edge, back, ink, text, soft, emboss). It also holds `TONE_BLOCKS` (Practice's yellow for exam cards, XP's amber for evolution trails) and `LAYER_CARD` (the body colour per theme and the layer sizes). The area colours and the mix recipe left `tokens.ts` and `area.ts`. The block values are written out, so each can be changed by hand. Both themes hold the same block values today, the ones §37/§40 computed, so nothing on screen changed |
| How code reads it | `useArea(slug)` gives the chips and `.block`. `useAreaBlock(slug)` and `useToneBlock('practice' \| 'highlight')` read the app's own scheme, so a block is right inside a scope. `useColorBlock` and `lightTwin` are gone |
| **One card component** | `apps/mobile/src/ui/LayerCard.tsx`, `<LayerCard paint title kicker complete band order>`. The band is a `title` (with a kicker and a done check) or custom `band` content (the roadmap's progress), and the rows are its children, any number. Rows read the card's colours with `useCardPaint()` (a concept's lesson numbers). `CardBand` and `ChapterBand` are gone |
| Words on faces | The card band, the course/concept head (`JourneyHero`) and the roadmap band set `paint.text`/`paint.soft` themselves, so a dark block can be given its own colours in `areaColors.ts` without touching code. The paper head, Explore spotlight and Research tiles still put their words in the light palette (`BlockScope`); give those `paint.text` too if their dark block ever differs |
| Brief papers | Untouched: `BriefHero`, `BriefSummary`, the brief cards (`brief/parts.tsx`, their own yellow palette) |

- **Checked:** typecheck and lint are clean. Headless Chrome at 390 px captured the course, concept, roadmap, brief and Explore pages in dark, and the course, concept and roadmap pages in light.
- **Roadmap rows (owner, same day: "don't need these"):** the "Next" badge and the italic line on why a paper comes at that point ("Start with how words become vectors.") are gone from all five roadmaps (`features/research/Timeline.tsx`, used by the Roadmaps screen and Research's Roadmaps pane). The outlined teal marker still shows the next step. The step notes stay in the data, just not on screen. The `roadmap.next` string was removed, and the row spacing was tightened now that nothing sits under the title.
- **Brief tabs (owner, same day: "only the names"):** the paper brief's Video | Summary | Connections tabs (`brief/BriefHeader.tsx` `BriefTabs`) have no icons now, just the labels on the same grey track with the sliding teal pill.
- **Brief tab bar 20% shorter (owner, same day):** everything in the bar is scaled down by about the same 20%:
  - **Bar:** 70 → 55 dp. Bar padding 8 → 6 dp.
  - **Track:** 54 → 43 dp. Track padding 4 → 3 dp; corners 12 → 10 dp.
  - **Tab:** 44 → 35 dp.
  - **Pill:** corners 8 → 6 dp, ledge 4 → 3 dp.
  - **Labels:** `label` 13 → `caption` 12.
  - **Touch target:** a 5 dp hit slop above and below each tab keeps it at 45 dp, over the 44 dp minimum.
  - The numbers are constants at the top of `BriefTabs` in `brief/BriefHeader.tsx`.

## 42. expo-video on web: play() interrupted (14 Dec 2026)

**Owner's report:** the Expo terminal filled with `[AbortError: The play() request was interrupted because the media was removed from the document.]`.

- **Cause:** expo-video's web player (`VideoPlayer.web.js`, 58.0.14) calls `<video>.play()` and drops the promise it returns. When playback is cut short before it starts, the browser rejects that promise with an AbortError. That happens when a reel is swiped away, when you switch from a brief's Video tab while the video is still loading, or when full screen swaps the `<video>` element. Nothing handles the rejection, so Expo's dev client logs it as an error. Reproduced in headless Chrome by tapping play on the student dropout brief and switching straight to Summary: one error per switch.
- **Fix:** a pnpm patch, `patches/expo-video@58.0.14.patch`, registered under `patchedDependencies` in `pnpm-workspace.yaml`. All five `play()` calls in the web player go through one `playVideo()`, which handles the promise and drops only an AbortError. Any other failure, such as `NotAllowedError` when autoplay is blocked, is rethrown and still surfaces. Both were checked: the repro now logs nothing, and with autoplay blocked the NotAllowedError still appears.
- **Why a patch:** the promise never reaches app code, so it can't be caught there. A global `unhandledrejection` filter would have to jump ahead of Expo's own listener and would hide errors by message text.
- **Upgrading expo-video:** the patch is tied to 58.0.14. On upgrade, check whether upstream now handles `play()`'s promise. If it does, drop the patch. If not, recreate it with `pnpm patch expo-video@<version>`.
- `pnpm patch-commit` reinstalled, which also rewrote the peer-dependency keys of `eslint-import-resolver-typescript` and `eslint-module-utils` in the lockfile. Their versions are unchanged.
- A running Metro has to be restarted (`npx expo start -c`) after the install: the old expo-video folder is gone, and a Metro started before the change took about 56 s per bundle.

## 43. Research's paper list as tiles (14 Dec 2026)

**Owner, 14 Dec 2026, on the Papers sub-tab's cards:** make them tiles, short enough that more papers fit in one view. A green, yellow or red dot for the level instead of "Intermediate" and its icon. The area as "ML", "DL", "CV", "Transformers" (not "Trans") or "LLM", with no icon. No "Reading"/"Completed" badge: finished papers go in a Completed section at the end. No original title and year line. The headline lighter, smaller and in a face nothing else on the page uses. Keep the bookmark. Then: no border in each area's colour (green ML, purple DL…), but one subtle colour aura for all tiles.

| What | Decision |
|---|---|
| The tile | `RxPaperCard` (`features/research-v2/components.tsx`), shared by V1's Papers list and V2's lists and shelves. One row: on the left the level dot, the area label and the headline; on the right the bookmark, centred. About 95 dp tall, down from about 210, so about 5½ tiles fit on a 390 × 844 screen instead of 2½. Shelf tiles keep a 2-line headline box so they line up |
| Level dot | `LevelDot`: 10 dp, green, yellow or red. Colours are `LEVEL_DOTS` in `theme/areaColors.ts`, with a deeper 1 dp ring in light so the yellow holds on white. Screen readers hear the level, and the tile's label reads "headline, area, level" |
| Legend | Text on the tile was ruled out, so the list's count row shows the key once: "21 PAPERS · ● Beginner ● Intermediate ● Advanced" (`LevelLegend`). Without it the dots would mean nothing to a new reader. Remove it if it isn't wanted |
| Area label | `DomainTag` is now just `areaAbbreviation()` (`features/fields.tsx`): ML, DL, CV, Transformers, LLM. Bangla uses "ট্রান্সফর্মার" for Transformers and keeps the acronyms. No glyph. It changes V2's other uses of `DomainTag` too |
| Headline | The new `paperTile` type: Source Serif 4 semibold (600, down from Inter bold 700) at 15/20, down from 18/24. No other text on the Papers page uses the serif |
| Aura | The coloured cap (`ColorCap`) is gone. Every tile wears `PAPER_TILE` from `areaColors.ts`: a pale teal rim and a deeper teal ledge, plus in light a soft teal glow (a shadow, as the brief card's). Dark has a muted teal rim and no glow, since a glow on black reads as neon (§40) |
| Completed | `ExploreSection` lists unread and in-progress papers in their order, then a rule and a "✓ Completed" heading, then the finished ones. The same split applies under search and filters. The count still counts all results |
| Kept elsewhere | `StatusTag` and `DifficultyTag` still exist for V2's paper and trail pages and the trail cards |

- **Checked:** typecheck and lint are clean. Headless Chrome at 390 px captured the top of the list in light and dark, and the end of the list (Completed section) in both.
- **Follow-ups (owner, same day):**
  - The level dot moved to the right of the tile, above the bookmark, and all three colours are muted ("less bright"; `LEVEL_DOTS`).
  - In dark, the tile's rim and ledge are a muted warm beige (`#3D372D` / `#7A6B52`), because the teal read green on black. Light keeps the teal ("it's good").
  - The beige only ever draws an edge on a black tile, never a surface, so the no-cream rule for pages and cards still holds.
- **Smaller area label (owner, same day: "as big as the title… looks so bad"):** a tile's area badge is now `Tag size="small"` (`ui/Bits.tsx`). Its text uses the new `tiny` type, 9/11 semibold (down from 11), in a 15 dp chip (down from 22), well under the 15 pt headline. Badges elsewhere keep the regular size.

## 44. Breakdown: one short video per section of a brief (20 Dec 2026)

> The tab described here was replaced on 24 Dec 2026 by a play button on each Summary section (§45). The data, the names and the language rule still hold.

**Owner, 20 Dec 2026:** a brief paper gets a new tab between Video and Summary. It holds five videos, one for each of the five Summary sections, each 30–40 s, portrait. The tab needs its own name: not "Video" (the overview already uses it) and not "Summary". The owner makes the videos in a separate chat. The app has the placeholders and everything needed to play them, end to end.

**Second pass, the same day:** the first version had a row of five part buttons with one video showing at a time, in the brief's 3D yellow card. The owner asked for:
- one page with the five videos in order, a line between each;
- no heavy 3D frame ("it just hurts the eye"), only a simple thin one.

The table describes the second pass.

| What | Decision |
|---|---|
| Name | **Breakdown** (Bangla UI: "ভাগে ভাগে", "part by part"). It says what the tab is: the paper broken into its parts, as opposed to the one overview. Rejected: "Clips" (sounds like highlights), "Chapters" (Learn's chapters), "Deep dive" (two words, too long for a quarter-width tab) |
| Tabs | Video \| Breakdown \| Summary \| Connections (`PaperScreen.tsx`, `BRIEF_TABS`). The tabs still slide in their order. With four tabs a label is about 80 dp wide at 390 px, so `BriefTabs` labels are one line with `adjustsFontSizeToFit` (down to 85%). At 390 px everything fits at full size |
| Layout | `brief/BreakdownTab.tsx`, one page from top to bottom: Problem, Method, Data, Results, Limits, then "Read the summary". Each part has:<br>• its section title, centred in the brief's display face (the Summary's titles, `SECTION_TITLE` exported from `BriefSummary.tsx`);<br>• its video in a thin plain frame: a 1 dp line in the `edge` grey and small corners, with no ledge, shadow or back layer. The frame hugs the video's own width, so a portrait video doesn't sit in black side bars |
| Between parts | A hairline in `edge` grey with a small brief-yellow diamond in its middle. The line draws out from the centre as the page comes in, and the diamond grows with it. Both are still with reduce motion. There is also one rule before the summary button |
| Five videos, one player | Five `useVideoPlayer` instances would load five videos together. So each part shows its poster with the player's yellow play button, in exactly the player's box. A tap mounts `LessonVideo` with the new `autoPlay` prop, and it starts as soon as it is ready. One plays at a time: tapping another part puts the previous one back to its poster |
| `autoPlay` (`LessonVideo`) | The player starts on its first `readyToPlay` status, or at once if it was ready before the listener attached. A `play()` in the player's setup was lost on web, because the `<video>` element doesn't exist yet. Headless Chrome confirmed the tapped video was playing (3.9 s in after 4 s) |
| No auto-advance | When a part ends, the next one doesn't start on its own. The page is read at the reader's own pace, and the next part is one scroll and one tap away |
| Coming soon | A part without a video shows "Coming soon · 30–40 sec" with the film slate glyph, in the same thin frame |
| Language | All five parts come from one card: the reader's if it has any Breakdown video, else English, else Bangla (`PaperScreen`'s `sectionVideos`). Mixing cards part by part would switch the narration's language mid-page (code review, 20 Dec 2026). The overview picks its card the same way |
| Data | `CardContent.section_videos` (`api/types.ts`), from `GET /papers/:id`. `usePaperDetail` carries it over from the server, like `explainer`. Backend: Prototype 2 notes §2.24 |
| Video tab | Unchanged: the overview keeps its yellow card. The owner's "no 3D frame" was about the Breakdown videos. If it should apply to the overview too, swap the overview's `Slab` for the same thin frame |

- **Checked:** typecheck and lint are clean. Headless Chrome at 390 px, on the running dev servers, captured the whole page in light and dark, with every part "coming soon" and with a real portrait video temporarily linked to Problem (removed afterwards). Tapping its poster started the video.
- **Dev setup, 20 Dec 2026:** the running dev API built its media links with `192.168.0.101`, the machine's Wi-Fi address when it started (`lanAddress()` in `src/config/env.ts`). The address is now `192.168.0.102`, so no video loaded in the app, the overview included. Restarting the API picks up the new address. The screenshots rerouted those requests to localhost.
- **The videos:** the prompt for the student dropout set is `docs/video-prompts/breakdown-studentdropout.md`. Adding them: Prototype 2 notes §2.24, "To add the five videos".
- **Student dropout set in (21 Dec 2026):** all five parts show their posters, with no "coming soon". Checked in light and dark at 390 px after the API restart, which also fixed the address: Problem starts on tap and was 3.8 s in after 4 s.
- **Follow-ups:**
  - ~~InstructGPT's five videos need a copy of the prompt with its facts.~~ Done: the owner sent the five videos, in on 21 Dec 2026 (Prototype 2 notes §2.24). Checked in the demo at 390 px: every part shows its poster, and Problem starts on tap (3.9 s in after 4 s).
  - `docs/schema-guide.html` has not been regenerated for `…017`. It needs `/schema-guide:update`, and a line for `paper_section_videos` in `.schema-guide/guide.json`.

## 45. Reading a paper: more room, clearer results, section videos from the Summary (24 Dec 2026)

**Owner, 24 Dec 2026:** improve the paper journey (discovery, header, Summary, videos) without redesigning the cards or changing the database. The five sections, the overview video, bookmarks, discussion and page references stay.

| What | Decision |
|---|---|
| Tab bar | On a paper it slides away after 20 px of scrolling down and returns after 12 px up. It always shows within 32 px of the top, and stays put on phones with a screen reader on (`shell/tabBarScroll.ts`). There it floats over the page, so hiding it never resizes the content |
| Open paper | The pinned bar is gone. An icon sits in the header, and a full-width button ends the summary |
| Tabs | Video \| Summary \| Connections. The Breakdown tab is gone (`BreakdownTab.tsx` deleted) |
| Main takeaway | One figure and one sentence with its page reference, above the five sections (`takeaway` in the brief). It is taken from the paper and doesn't repeat a section's opening line |
| Reading progress | Five segments under the tabs (`SectionProgress.tsx`), filled up to the section on screen. Tap one to go there. No labels or percentages |
| Section videos | A play button in a section's header, only when that video exists. It opens `/breakdown/[id]?section=` (`BreakdownViewer.tsx`): one video at a time, swipe or use the arrows, title and "3/5", no loop and no auto-advance. The swipe hint shows once (`seenSwipeHint`). Back returns to the same tab, section and scroll position |
| Key concepts | "Before you read" is now one quiet "Key concepts · optional" line under the title, so the title has the full width |
| Key Results | A new `compare` block (two values, bars, one line of meaning); bar charts take a `meaning` and a `note`. Numbers, margins of error, conditions and page references are the paper's |
| Discovery tile | Headline, area, year, reading time, the video's poster with a play mark, level, bookmark. Reading time is counted from our summary's own words at 180 a minute (`read-time.ts`). Posters come from the paper's own query, for brief papers only, so no API or database change |

- **What a level means:** the difficulty of our explanation, not of the original paper, since our explanation is what the reader opens. A paper without a level now shows none; it used to be called "intermediate". No level is worked out automatically.
- **For the owner to check:** InstructGPT is marked "advanced". That level probably predates its five-section brief, which reads easier. It was left as it is.
- **Two web bugs found by testing Back:**
  - On a phone's browser, a page sliding in from the right counted as overflow. The browser doubled the layout for about 100 ms, which cut off the scroll position of the page below. The app's root now clips (`app/_layout.tsx`).
  - A covered page is hidden and measures 0 by 0. `Reveal` and `SmoothHeight` took that as a new height and shifted the page by 20 px on return. They now ignore it.
- **Web stack:** a card as large as the window only got a minimum height, so a paper's page grew instead of scrolling. `stackOptions` now sets the height (`shell/AppStack.tsx`).
- **Checked in the demo, in headless Chrome:** 390 × 844 and 360 × 640, light and dark, English and Bangla. Back restored 3092, 1500 and 700 px exactly. Also: missing section videos and overview, a paper without a brief, bookmark, Open paper, posting a comment. Types and lint are clean in the app and the demo, the API's types and its research and paper-library tests pass, and the demo builds.
- **Not checked:** a real phone (iOS or Android). The tab bar, the swipe and Back should be tried there.

## 46. One file per paper, one place for the structure (24 Dec 2026)

**Owner, 24 Dec 2026:** changing the structure should mean one file, for every paper; changing one paper's content should mean that paper's file. Behaviour and content are unchanged. Paths in earlier sections (`papers/briefs/`, `mock/catalog.ts`, `PAPER_BRIEFS`, `demo/videos.mts`) are the old ones.

| To change | Go to |
|---|---|
| One paper: its card, figures, headline and level, Learn first, citations | `packages/shared/src/papers/content/<key>.ts` |
| One paper's five-section brief | `packages/shared/src/papers/content/<key>.brief.ts` |
| What every paper has | `packages/shared/src/papers/types.ts`, `brief-types.ts` |
| How every paper page looks | `apps/mobile/src/features/research/PaperScreen.tsx`; its blocks in `brief/`, the 11 parts in `summary/` |
| The order of papers | `PAPER_LIBRARY` in `packages/shared/src/papers/index.ts` |
| An area's roadmap (it spans papers) | `roadmaps` in `apps/api/src/scripts/seed-data.ts` |
| Paper videos | `apps/api/demo/explainers/manifest.json` |
| Courses and their steps | `apps/api/src/scripts/demo-data.ts` |
| One lesson video | `apps/api/demo/videos/<slug>.mts`; shared drawing helpers in `kit.mts` |
| One worked-example board | `apps/api/demo/boards/src/<name>.html`; the shared look in `kit.css` and `kit.js` |

- **Before:** one paper was spread over its card, `briefs/`, the app's `mock/catalog.ts`, and two lists in the API's `seed-data.ts`. The type check now fails if a paper misses a part.
- **Seeding:** `db:seed` and `db:seed-demo` share `sync-content.ts`; before, each repeated the steps and messages.
- **Left alone on purpose:** the two paper page layouts (with and without a brief) stay together in `PaperScreen.tsx` until every paper has a brief. The interactive and diagram lesson pages keep their own CSS, because each must open as a single file.
- **`demo/` (its own repository) still has the old layout.** It works as it is. At the next copy, take `types.ts`, `brief-types.ts` and the two papers' files from `content/`, and update its `shared/src/papers/index.ts` to match.

## 47. Dataset and Experiments: the five sections reordered (24 Dec 2026)

**Owner, 24 Dec 2026, with six mobile references:** the five sections become Problem & Research Questions, Dataset, Experiments, Key Results, Limitations & Future Work. Dataset holds only the data; every method and test moves to Experiments. The section videos follow the same order. The content of the references goes on the student dropout paper first.

| What | Decision |
|---|---|
| Order | Set once, by `PAPER_BRIEF_SECTIONS` (`packages/shared/src/index.ts`). The Summary, the reading progress, the video viewer and its swipe all read it |
| Keys | `data` is Dataset and `method` is Experiments. The keys stay, because each names its content and is what ties a section to its video. So no migration, no new video rows, and old `?section=` links still open the right video |
| Card layout | Titles start at the left. Blocks sit straight on the card with a hairline between them; the sunken wells and the research-questions panel are gone. The only inner boxes are a diagram's nodes and a figure's frame. This applies to every brief |
| New blocks | `lead`, `stat`, `split`, `notes`, `fork`, `testing`, `top`, `figure`, `gaps` (`brief-types.ts`, drawn in `brief/blocks.tsx`). All are components that adapt to the width |
| Key Results (second reference, same day) | One card, one video button, three questions: which model predicted best, what helped it predict, who dropped out earlier. It replaced a separate "Risk factors" card, whose code is gone. The reference cites §4.1–4.3 from p. 10; the brief says §4–4.3 from p. 9, where two of the four accuracies are printed. Fig. 5 is still the original image, as the reference says ("unmodified"); everything else is native |
| Sources | One line of links at the foot of each card (`sources`), instead of a chip on each chart |
| Survival curves | The paper's own Fig. 5, unchanged, because its licence (CC BY-NC-ND) forbids adapted versions. Bundled in `apps/mobile/assets/papers/` and listed in `brief/figures.ts` |
| InstructGPT | Same words and numbers. Its Models, Baselines and Evaluation rows moved from Dataset to Experiments |

- **Source corrected:** the reference cites §3.4 for the models' accuracy. The brief cites §4, pp. 9–10, where the 14 Dec check found the numbers.
- **To check against the PDF:** the paper could not be opened on 24 Dec. These lines come from the references and were not in the earlier check: the data-availability wording (p. 20), "Prediction does not establish causes" with its next step, and "not to label students". `checkedOn` is still 14 Dec.
- **Before release:** the licence is non-commercial. If the app earns money, get permission for Fig. 5 or remove it (delete its line in `figures.ts` and the words still stand). The bundled copy was cut from the reference image (673 × 533); swap in the publisher's file for a sharper one.
- **No longer shown for the dropout paper:** the 777 / 66 / 42 counts, the 5% per year of age, and the Contribution text. The references leave them out. The 11-part card still has them.
- **Videos:** untouched. The dropout "data" video was made for the old "Data & Experiments" section, so it also mentions the models and testing.
- **Checked in the demo, in headless Chrome:** 390 × 844 and 360 × 640, light, dark and Bangla. Each button opened its own video, the swipe goes Dataset to Experiments and back, and Back returned to the same position, on both papers.

## 48. Roadmaps redesigned: topic chips, joined paper cards, a collapsing progress head (24 Dec 2026)

**Owner, 24 Dec 2026, with three references:** compact topic navigation, connected paper cards, progress, completed states, the next paper highlighted, and a sticky head that collapses. UI only: the papers, their order, the data and the progress rule (`pathProgress`) are unchanged, and so is the Papers sub-tab.

| Part | Now |
|---|---|
| One view | `features/research/RoadmapView.tsx`, used by the Research tab's pane and the Roadmaps screen. `ResearchHome.tsx` is gone; `CardGap` has its own file |
| Topics | `FieldTabs.tsx`: a row of chips that stays on top, in place of the hologram ring. A sideways swipe also changes topic (`FieldSwipe.tsx`), and a new topic starts from the top |
| Head | Name, description, Library, progress. As it scrolls away, a compact bar with the name, "2/6 read" and the progress takes over, driven by the scroll position, so it reverses the same way |
| Papers | `Timeline.tsx`: a check on a read paper, a filled number and coloured outline on the next ("Start here", then "Next paper"), an outlined number after that. The rail is coloured between two read papers |
| Colours | `roadmapPaint` in `theme/areaColors.ts`, made only from each area's existing colours |

- **Kept beyond the references:** the save button on library papers, because saving from a roadmap already worked. "New" and "Trending" moved into the line under the title. The area tag on each paper is gone: the head already names the area.
- **Supersedes** the 14 Dec decision to have no "Next" label (§41).
- **Left in the tree, unused:** the hologram (`features/research/holo/`). Follow-up: delete it, and `three` with it if nothing else uses it, once the owner is sure it is not coming back.
- **Checked** in the demo with headless Chrome: 390 and 320 dp wide, light, dark and Bangla; none, some and all papers read. Not yet run on a phone, or in `apps/mobile` against the API (typecheck and lint only).

## 49. The Learn tab, more compact (24 Dec 2026)

The owner asked for more room for the lists on the Learn tab. Only that page changed.

| Part | Now |
| --- | --- |
| Continue and Practice tiles | About 101 dp high instead of 172, still side by side. The course title is 14 dp over two lines at most, and "35% complete" sits beside the bar. The target square is 32 dp and the arrow 28 dp; the whole tile is the button. This replaces the sizes in §15 |
| Course cards (Courses and External free) | Less padding and tighter lines. "Completed" moved onto the lesson-count line, so a finished course is a line shorter. Type sizes are unchanged |
| Concepts | A two-column grid (`ConceptCard`, which replaces `ConceptRow`). The name always holds two lines, so every card is the same size. The chevron is gone to give the name the full width. With an odd number, the last card keeps its half |

**Card style, second pass (same day).** The coloured top band is gone from course and concept cards. Each is now a `ListCard` (`rows.tsx`): a white face, a 1 dp slate outline and a solid 3 dp shadow offset right and down. The area's colour is only in the glyph and the area's name. Clear space between cards is 14 dp in Courses and External free, and 12 dp both ways in Concepts. Course cards have a little more padding. In dark the face stays the dark surface with a grey outline. No new colours. `ColorCap` is still used on other pages.

## 50. Every header on its own colour (24 Dec 2026)

The owner asked for the headers to stand out more from the page. They used to share the page's colour.

- **One band for all:** `headerBand` in `ui/ScreenHeader.tsx`: a solid colour that also holds the status bar's inset, with no border. Home, Learn, Explore, Research, Profile, paper search, Edit profile, Create and every `ScreenHeader` page use it. Change the look there or in the tokens.
- **Colours:** `header` and `headerTrack` in `theme/tokens.ts`. Light: silver. Dark: a neutral grey on the black page. Every hue already means something (an area, Practice, XP), so the header has none. A first try in pale teal with a teal rule was rejected: too close to the ML green, and accent borders are banned.
- **Text on it is ink.** Amber and teal are under 4:1 on silver, so "Level 6", a session's XP and clock, and Cancel (Explore, Edit profile, Create) are ink. In an exam's last minute the clock icon turns red.
- **Pages with their own header colour keep it** (`tint`): a paper, a course, a concept, Practice. Reels and videos stay black.
- **`ScreenHeader` lost `surface` and `divider`:** every untinted header now looks the same.

## 51. Progress as an achievement page (26 Dec 2026)

The owner asked for XP, Progress, the level collection, the alias sheet, XP history and the level-up to feel like a premium achievement system instead of a settings or activity page. It was built in `demo/` first, then copied here unchanged (`features/xp/` is byte-identical in both). Only the look changed: no XP rule, threshold, alias eligibility, API call or schema.

| Part | Now |
| --- | --- |
| Order | One scroll, no tabs: level card, profile alias, level collection, ways to earn, recent XP. Section heads are tighter than Learn's (`SectionHead`: 20 dp above, 10 under) |
| Level card (`LevelCard.tsx`) | The banner's dark face in a layered frame: 2 dp rim, 5 dp ledge, XP's amber back layer offset 6 dp (`PROGRESS_PAINT.heroBack`). A 96 dp emblem in depth, the level, the alias in amber and the XP total. Under a groove: the next alias with its small emblem, "Level 7 at 1400 XP", a sunken track with an embossed amber fill that fills on open, then "270 XP to go" and "1130 / 1400". At the top level an amber "Every level collected" plate replaces the bar and the total stays |
| Emblems in depth | `Emblem` takes `depth` (a 4-unit side in a deeper shade of the rim, extruded down and right) and `cast` (a solid shadow beyond it). `locked` is now a greyscale crest from `PROGRESS_PAINT.lockedEmblem` instead of an outline. Notifications passes neither, so it is unchanged |
| Level collection (`LevelCollection.tsx`) | A three-column grid of equal tiles, 12 dp apart. Each tile: level, emblem, name (room for two lines, so nothing truncates), XP, status. Earned: white, ledge, check. Current: raised 3 dp on a teal rim and ledge, a "Current" tag. Next: the `highlight` tone block with the XP to go. Locked: flat (no ledge), grey face, diagonal hatching, greyscale emblem, padlock plate, "Locked" |
| Profile alias | A raised card: the alias shown on the profile, then "Follows your level" or "Your level: 6 · Pathfinder", so the shown alias never passes for the earned level |
| Ways to earn (`EarnRules`) | Every rule in three raised panels (Learning teal, Practice and Quizzes & exams in Practice's yellow), XP right-aligned, daily limits kept. A rule is grouped by its code, so a rule added later still shows |
| Recent XP | The latest three. The activity (lesson, course, question, quiz) is the main line and the reason sits under it, with an activity glyph and the amount in gold. No XP yet: "Start learning" (`go.learn`, new) and "Practise" |
| Alias sheet | "Your level's alias" in a full-width card, then a two-column grid of equal cards. The picked card is raised on teal with a check. Team aliases sit under "Special aliases" on amber. The subtitle says the earned level and the alias shown. Still one tap to pick |
| XP history | Day heads with the day's total, no per-row time. A day's awards are one raised panel; a level reached breaks it as an amber achievement card with its emblem |
| Level-up | The emblem rises from below in depth while 12 solid amber rays open and turn a little behind it, with a "New alias unlocked" tag. Confetti went from 32 pieces to 22. Still a dialog that any tap closes |

- **Colours:** all new block colours are in `PROGRESS_PAINT` (`theme/areaColors.ts`) plus `depth` on each emblem paint (`emblems.ts`). Nothing is translucent. Dark stays pure black: the brief said "dark navy", but navy is banned (§40).
- **Next tile in dark** keeps its solid amber, like the Practice tile keeps its yellow.
- **Checked** in headless Chrome at 390 dp in light, dark and Bangla, in the demo and here against the local API. Also checked: the top level, no XP and the level-up, each forced with temporary hooks since removed. Not yet run on a phone.

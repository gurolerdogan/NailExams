# NailExams — Project Context for Claude

> Read this at the start of every session. Always read current file contents before editing.
> Repo: `github.com/gurolerdogan/NailExams` (public) · active branch: `develop` · **current version: 2.0.0** (on `release/2.0`)

---

## The org

NailExams is run as a lean agent org: founder + `cto`, `product`, `growth` agents
(`.claude/agents/`) and a `release` skill (`.claude/skills/release/`). Company memory lives in `org/`:
read `org/README.md` (roles, decision rights, cadence) and `org/DECISIONS.md` before making product or
architecture calls. North star: Weekly Active Revisers (`org/NORTH_STAR.md`).

---

## What this app is

A React Native (Expo) mobile app where GCSE/A-Level students log past-paper marks, see how ready they
are for each exam and win back the marks they dropped. Fully local storage — no backend, no sync, no server.

---

## Mark bank beta (2.0 beta) — read this first, it overrides the older sections below

Spec: `org/specs/2.0-beta/ux.md`. The main path is marks from past papers, not 1–5 ratings or 25-minute
topic sessions. Sections below marked "(pre-beta)" describe code and data that are kept but not shown.

- **New look (build 13)**: one light theme, font Figtree, ink `#14201B` on white, soft cards, a colour glow at the
  top. Shared parts in `components/ui/`: `Text` / `TextInput` (always import these, never React Native's, or the
  font is lost), `Glow` (`glowFor(percent)`), `StepBars` (five rising bars, 20% each; null = grey), `Screen`
  (`Screen`, `ScreenTitle`, `TopBar`, `RowCard`, `GoIcon`). Sheets use `theme.colors.sheetBg`, cards `cardBg`.
  Fonts are embedded by the `expo-font` plugin in `app.config.ts`; `react-native-svg` draws the glow (native:
  an older dev client can't run this). Icons are Ionicons, no emoji on the main screens.
- **Tab bar** (`navigation/TabBar.tsx`, sizes in `tabBarMetrics.ts`): **Nail it** · Today · **+** · Subjects · Settings
  (build 14: the first tab says "Nail it" to students; code, comments and this file still call it Ready).
  The + opens Log marks from any tab (on a paper's page, that paper) and replaces the old "+ Log marks" button.
  Hidden on Session. Tabs draw their own titles; only Settings sub-screens keep the native header.
- **Small phones**: check 375×667 and 320×568. Log marks always keeps one row of questions (`gridRoom`).
- **One model.** `utils/marksReadiness.ts` `buildMarksModel()`, loaded by `services/marks/loadMarksModel.ts`.
  Screens read it through `components/readiness/useMarks.ts` (reloads on focus, foreground and
  `onMarksChanged()`). Old ratings never move a bar: a topic only shows them as a muted "felt 3/5".
- **Logging and redo UI** (`components/marks/`) is opened only through `navigation/marksLauncher.ts`
  (`openLogMarks`, `openRedoList`). It is drawn as plain views, not a Modal: close your own Modal first.
  Closing it fires no focus event, so refresh from `onMarksChanged()`.
- **Today** (Plan tab): `services/today/todayService.ts` (`ensureToday`, `putOffTimed`, `previewDay`),
  snapshot in `NE_TODAY_V1`. Settings = minutes per day + study days. The topic plan (`NE_PLAN_V1`) is never
  shown, rolled or used for reminders; only Edit subjects writes to it (drops a removed subject's future).
- **Timed papers in Today**: up to 2 due redos always come with one, over the minutes if need be. After
  "Not now", or a study day where it was left undone, none is offered for 2 study days
  (`TodaySnapshot.timedFrom`). Timed and find-level papers skip a series with ≥ 25 marks of quick logs.
- **Ready % (build 17)**: Σ over the paper's topics of usual share × score × filled. A topic is full after two papers'
  worth of its marks (`PAPERS_TO_FILL`); second goes and cleared redos count half (`WON_BACK_WEIGHT`). So one good
  paper is ~35%, not 69%. `PaperMarks.percent` = ready, `.tried` = "You're getting 69% on what you've tried"
  (Ready's top and Exam detail). Shown from 20 marks, each question counted once. Topic scores come from first goes only.
- **A question's marks bank once (build 17)**: `utils/markLedger.ts` replays the logs in time order, nothing extra is
  stored. Same printed paper = same paper id + year (or Specimen); school mocks, no year, "Whole subject" and "6b"
  can't be matched. A second go adds only its extra marks, as won back; it never wins back what a redo already did.
  Use `marksStats` / `lifetimeMarks` for "banked" and "won back", never a sum of `earned`. A later log of the same
  questions takes over the older open redo (reads `removed` in the model only). Cleared redos are kept two years.
- **Logged before (build 17)**: Next / Save on questions already in the bank asks (`components/marks/repeat.ts`,
  `RepeatStep`): did them again · same work (opens the old log, or `replaceMarkEntries` when the new one covers
  more, e.g. the whole paper) · redo the dropped ones. Asked once per set of questions; never when editing.
- **Log marks (build 18, spec `org/specs/2.0-beta/log-ux-eval.md`; wins over the older notes on this sheet)**: steps are
  marks → (paper → year) → which questions / which topics → save, one main button per page (Next, or "Save · full marks").
  The extra key is "→" or "All 33". On a labelled paper with ticked questions (`namesQuestions(d)`) a quick log asks
  **which questions** lost marks (`QuestionStep`), not which topics; the topic is filled in when the question has just one.
  Saved as `MarkEntry.lostQuestions` with `topicTags: []` on `kind: 'quick'` (no migration: older logs keep and edit
  `topicTags`, `LogDraft.byTopic`). Never read `lostQuestions` as "whole paper only". A redo per named question, plus
  one for marks nobody placed. Unlabelled papers still ask topics. Whole paper = total, then a page of questions.
- **+ defaults (build 18)**: a paper logged just now, else Today's paper with its year and questions (`components/today/todayAsk.ts`),
  else the last paper, else the next exam's. No "Timed?" question: `timed: true` comes only from our own timer.
  "Logged before" comes after Next; "I'm fixing my old log" keeps the score just typed when the questions are the same.
  Undo on the toast removes the log and reopens the sheet as it was (`onReopen`). Years without a PDF sit behind "Other years".
- **Question topics (build 17)**: `data/questionTopics.ts` says which topics each question is on and for how many
  marks. IAL P1 (WMA11, 17 sittings) so far; other papers wait for the testers. Labelled: the ticked questions' topics
  are the chips ("Other topics" shows the rest). Not labelled: dropped marks go to the tapped topics, the rest is
  spread by usual share (`getTopicWeight`). Adding a sitting to a labelled paper means labelling it (guarded by a test).
- **Redos**: a quick log makes one redo scored on the marks dropped (`outOf` = `lostAtLog`, at least 10 min);
  a whole-paper row is scored on the question's marks. A row without "of" counts as marks dropped, and
  its topic then shows no % (`sizeUnknown`). Logs + redo items are saved in one `multiSet` under the account that started the save.
- **Session modes** (`PracticeNavigator` `SessionParams`): topic `blurt` / `rate` open on the rating step, the
  timer is opt-in; `timed` = exam-length paper timer with a hundreds-of-minutes digit, then "Log it".
- **`constants/beta.ts` `BETA_ALL_FREE`**: the one switch. True → `isPlus` for everyone and Plus promos, paywall
  entry, analytics, badges, level-up and share cards are hidden.
- **Choosing a timed paper (build 16)**: `components/marks/TimedPaperSheet.tsx` (a Modal) picks the year, or Specimen /
  School mock (`source`, no series). Opened by Exam detail's "Start a timed paper" and by "Choose another year" on the
  timer before Start (also for Today's papers; not for "last 3 questions"). `source` travels like `series`: Session
  params, `NE_RUNNING_PAPER_V1`, the "Time's up" payload, `openLogMarks`.
- **Reminders**: main reminders name Today's items for the next 3 reminder days
  (`notifications/todayReminder.ts`), then generic copy. Rest days come from `studyDays`. Activity
  (`notifications/activity.ts`) = logs, redo tries, blurts and ratings. Payload is `{ type }` only and a tap
  opens Ready. Rebuilt on `onMarksChanged()` too. The weekly summary counts marks banked / won back, never a score.
- **"Time's up"** (`notifications/paperAlarm.ts`, id `ne-paper-end`): one notification for the end of a timed
  paper. Set on start / resume, cancelled on pause, finish early, leaving and sign-out (not at zero, so it can
  ring). Not a reminder: rebuilds and the back-off ignore it. Tap → the open timer, else that paper's log.
- **App closed mid-paper**: `NE_RUNNING_PAPER_V1` holds the running paper and its end time (or the seconds left
  while paused; cleared on leaving). `navigation/offerRunningPaper.ts` asks once per app start: carry on (`endsAt` param; the countdown
  itself is unchanged), log it, or stop.
- **Edit subjects**: `saveSubjects()` deletes the marks of subjects that are gone, so a removal or board switch with
  marks, ratings or blurts always asks first. Being in the old plan no longer blocks removal.
- **Ready (build 11, spec `org/specs/2.0-beta/ready-ux-eval.md`)**: Next up = Today's first open
  non-review item, started in place through `components/today/startTodayItem.ts` (same main action
  as its Today card, shared with PlanScreen: redo → redo list, timed/timing → timer with
  `returnTo: 'Plan'`, rest → log sheet; fires `today_action_started`). Small line "1 of 3 today · about 25 min"
  (the item's time, `nextUpTime()`; "Next up · …" for a one-item list), title from `nextUpTitle()`
  ("Do Q1–5 of Maths P1 Oct 2025", no time, so large text can't cut the time off). Nothing to start → one
  day line (rest / all done / exam day), never a second Log marks. "n questions to win back"
  at the bottom once anything is logged (`openRedoList()`, whole list). No "Today: n things" line.
- **Ready's top** (`ReadyHero.tsx`): the next exam's paper (else the first undated one), its % or "20 more marks".
  Then Next up, then one card per paper (`ReadinessPane`), the redo row last ("3 questions to win back").
- **Bars**: no % yet → "8 more marks" on the card (`marksToShow`, never "x/20": reads as a score; topics
  with too few marks say "few marks yet"), one pane line for the paper
  closest to a % ("8 more marks of P1 to see your %", empty: "Log 20 marks of P1 questions to see how
  ready you are"), an arrow on each card. Exam detail's tile ("8 more" / "marks to see your %") and a11y labels say the same. The first % on Ready
  gets one dismissible line: what it means, or "Your % works differently now" for students who had one before build 17
  (`readyNotesStorage`, `NE_READY_NOTE_V2`: new / changed / done).
- **Walkthrough**: once, over the tabs after onboarding (not before sign-in), device key
  `NE_WALKTHROUGH_V2_DONE` (unscoped: sign-out and wipes keep it; old `NE_WALKTHROUGH_DONE` unread).
  Notification taps and the running-paper question wait for it. The build 9–10 "runs on marks" card and
  `marks_migration_card` are gone (`NE_MARKS_CARD_SEEN_V1` kept in STORAGE_KEYS only for wipes).
- **Ready tour** (`components/readiness/ReadyTour.tsx`, build 12): after the walkthrough, dims Ready and lights one
  control at a time: a paper card ("Tap a card…"), the +, Next up (when there is one), the tab bar. Ready offers
  its targets through `navigation/readyTour.ts` while focused; leaving Ready takes the offer back. Once per
  device (`NE_READY_TOUR_V2_DONE`, unscoped); the ? at Ready's top right and Settings → "Show me around" replay
  it. No analytics event. **Build 14**: after the + it walks through Log marks (`LOG_TOUR_STEPS`) on an example
  sheet: `MarksHost` draws `LogSheet` with `tour={step}` and `exampleDraft()`, which can't be touched, saves nothing
  and logs no event; controls register through `logTourTarget`. `ReadyTour` is mounted above `MarksHost`, and a real
  sheet (`setSheetOpen`) puts the tour away. **Build 15**: a ✕ at the top right on every step; the card is clamped
  to the screen; the example sheet is `still` (no slide), because iOS measures a natively animated view where it
  started (below the screen). The web preview animates in JS and can't show that bug.
- **Log marks (build 14)**: `KindSwitch` under the paper shows both choices with what they mean (Some questions /
  Whole paper). "Which paper?" closes only on Done, so its Question paper and Mark scheme buttons are seen.
  Dropped marks: "What was it on?" (topics), then "What went wrong?" (`ReasonChips`, 2×2, a second tap clears).
  Whole paper: the questions show what they're worth, then "−4"; a question we know the size of is one page with a
  number per mark (`QuestionEditor` `sized`), others (sub-parts, unknown papers, older logs that disagree) keep the keypad.
- **Plan your week (build 14)**: until minutes were saved once (`PlanConfig.minutesPerDay` set → `weekPlanned` on
  `ensureToday()`'s result), Ready and Today show "Plan your week" instead of "Rest day". It opens PlanSettings with
  `returnTo`, where "Save my week" keeps even the defaults. A rest day then names the next study day.
- **Question picker** (build 12): `data/paperQuestions.ts` holds the marks of every question for the 828 sittings in
  `paperPdfs.ts` (read from the question papers, each checked against the printed total). Quick log: tick
  Q1, Q2 … (`QuestionGrid`), "out of" fills itself (`toggleQuestion`); whole paper: the real question numbers,
  "of" prefilled. Papers we don't have (AQA, OCR, GCSE, mocks, specimen, before 2020) keep the text box.
  Adding a sitting to `paperPdfs.ts` means adding its questions too (guarded by a test). Today's half paper
  ("Q1–5") uses the sitting's real count and opens the log with those ticked.
- **Subjects**: "felt n/5" and the blurt line only on topics with no marks; topic sheet = Log marks,
  with Blurt it + Rate how it feels behind one "More" link.
- **Plain words**: "Practise · X", "First go · P1", "Where you drop the most", "which year?". Keep "Banked".
- **Past-paper PDFs** (`data/paperPdfs.ts`, read via `pastPaperLinks.ts` `getPaperPdfs`): exact Pearson question
  paper + mark scheme per paper id and series, every Pearson Edexcel paper in PAPER_MAP (all IAL units + UK A-Level;
  not 9ma0-03, printed as two booklets; option papers via `PEARSON_CODE`), standard papers, Jan 2020 – Dec 2025,
  Pearson's public `/content/dam/pdf/` folder only — never `/secure/`, never third-party copies). A paper with a list
  is only suggested series from it (`suggestSeries`); others keep the 12-month rule. Shown on Today cards, the log
  sheet, redo cards and the timed paper screen; everything else falls back to the subject's past-papers page.
- **Analytics**: marks events only through `services/marks/markEvents.ts` builders (counts and buckets).
- Copy: `readinessCopy.ts`, `todayCopy.ts`, `subjectsCopy.ts`, `sessionCopy.ts`, `marksCopy.ts`.

---

## Tech stack

- React Native + Expo SDK 54 (managed workflow, dev client builds via EAS)
- TypeScript (strict)
- React Navigation v7 — bottom tabs + native stack
- AsyncStorage for all persistence (via custom storage wrappers)
- Firebase Auth (email/password, Google Sign-In, Apple Sign-In)
- PostHog analytics (`posthog-react-native`, US region `us.i.posthog.com`)
- RevenueCat (`react-native-purchases` v10) — iOS key configured, Android key placeholder
- `@react-native-community/datetimepicker` — native time picker for notification settings
- `react-native-view-shot` — branded image card export in AnalyticsScreen
- `expo-store-review` — in-app review prompt
- `expo-notifications` — local push notifications (DAILY + DATE triggers)
- `expo-image-picker` + `expo-image-manipulator` (2.0) — blurt photos: capture/pick, resize, re-encode (strips EXIF)
- `expo-file-system` (2.0, `expo-file-system/legacy` API) — blurt photo files

---

## Folder structure

```
src/
  screens/
    auth/             # LoginScreen, SignUpScreen, ForgotPasswordScreen, PasswordResetConfirmationScreen
    onboarding/       # OnboardingExamLevelScreen, OnboardingSubjectsScreen, OnboardingConfirmScreen
    HomeScreen.tsx
    PracticeScreen.tsx
    PlanScreen.tsx
    PlanSettingsScreen.tsx
    EditSubjectsScreen.tsx
    SettingsScreen.tsx
    LogsScreen.tsx
    AnalyticsScreen.tsx
    PaywallScreen.tsx
    ChoosePlanScreen.tsx
    ExamDatesScreen.tsx     # 2.0: one row per exam paper, grouped by subject (unmapped subject = one row)
    ExamDetailScreen.tsx    # 2.0: one paper — readiness, "checked in x/y", topics weakest first, hide paper
  navigation/
    RootNavigator.tsx
    AuthNavigator.tsx
    OnboardingNavigator.tsx
    TabNavigator.tsx        # 2.0 tabs: Ready · Plan · Subjects · Settings. Route names stay
                            # Home / Practice (labels only), so navigate() calls and deep links are unchanged
    HomeNavigator.tsx       # HomeMain (Ready) + ExamDetail; owns the header (tab header off)
    SettingsNavigator.tsx   # SettingsHome, EditSubjects, PlanSettings,
                            # Paywall, ChoosePlan, Analytics, ExamDates, Logs
  services/
    auth/             # authService (Firebase + Google + Apple sign-in/up/out)
    analytics/        # posthog.ts — PostHog singleton, capture(), identifyUser()
    notifications/    # notificationService.ts — schedules via expo-notifications (main rolling, extra DAILY, weekly)
                      # reminderSchedule.ts — PURE kind-rhythm rules (usual time, back-off, exams, weekly copy)
                      # notificationTap.ts — PURE tap → target (session / weekly card / home)
                      # __tests__/ — Jest tests (expo-notifications mocked)
    purchases/        # purchasesService.ts — RevenueCat configure/offerings/purchase/restore
    storage/          # nailexamsStorage, planStorage, practiceStorage,
                      # notificationStorage, keys.ts
                      # weeklyGoalStorage.ts — DEPRECATED, key still in keys.ts but value no longer used
    plan/             # generateWeeklyPlan.ts — spaced-repetition priority scoring
    logging/          # logEvent.ts — local log + PostHog forward
    seed/             # preloadGcseTopics.ts (also handles A-Level)
  context/
    AuthContext.tsx
    ThemeContext.tsx
    PlusContext.tsx   # isPlus, FREE_SUBJECT_LIMIT_GCSE=15, FREE_SUBJECT_LIMIT_ALEVEL=5 (= caps, free),
                      # MAX_SUBJECTS_GCSE=15, MAX_SUBJECTS_ALEVEL=5, WARN_SUBJECTS_GCSE=12
                      # PLUS_GATE_BYPASS = true in Expo Go (Constants.appOwnership === 'expo')
  data/
    subjectIndex.ts       # 2.0: subject-first index derived from *_SUBJECT_GROUPS: getSubjectIndex(level) →
                          # { subject, boards: [{ board, catalogName }] }; parseCatalogName (Edexcel International
                          # before Edexcel), findByCatalogName, POPULAR_SUBJECTS, DEFAULT_BOARD / defaultBoardFor,
                          # searchSubjects, legacyDisplaySubject. Legacy unbranded keys are never listed.
    gcseTopicCatalog.ts   # 57 GCSE subjects (AQA/Edexcel/OCR), ~1500 topics
                          # 63 A-Level subjects (AQA/Edexcel/OCR) + 7 legacy unbranded keys, ~1700 topics
                          # Reviewed vs board specs 2026-11-28; optional-route subjects list ONE common route
                          # Seeds topics only when a subject is added — editing it never changes existing users' topics
                          # exports: GCSE_SUBJECT_GROUPS, ALEVEL_SUBJECT_GROUPS, *_SUBJECT_PRESETS
                          # 2.0: + 10 Pearson Edexcel International A Level (IAL) subjects, group
                          # 'Pearson Edexcel International' (4th A-Level group), names "Edexcel International …",
                          # topics written unit by unit with the unit code as prefix ("P1: …", "U4: …")
    paperMap.ts           # 2.0: PAPER_MAP (A-Level only) subjectName → Paper[] { id, name, short, durationMins?,
                          # topics: string[] | 'ALL' }, joined to topics by NAME at runtime (no migration).
                          # getPapers(name, examLevel) → fallback [{ id:'all', name:'Whole subject' }] for GCSE /
                          # unmapped. papersForTopics(): a subject whose STORED topic names match the map poorly
                          # (< 80% in a named paper, or a named paper at 0; e.g. 1.7.0 names) gets Whole subject. Paper ids = board component / IAL unit codes, never rename (stored on device).
                          # Guarded by data/__tests__/paperMap.test.ts (names must exist in the catalogue).
                          # paperKey(subjectId, paperId) = hiddenPaperIds value. Lit/History/Geography + AQA/OCR
                          # Business deliberately unmapped (Whole subject).
    pastPaperLinks.ts     # getPastPaperLink(examLevel, subjectName) — GCSE and A-Level share subject names
  components/
    subjects/         # 2.0: SubjectBoardPicker + BoardSheet (onboarding step 2 + Edit subjects),
                      # subjectPicks.ts (pure: picks, caps, diffSubjects, plan/profile clean-up, copy)
    readiness/        # 2.0: ReadinessPane (one subject pane, bar per paper; compact when 1 paper),
                      # useReadiness() (topics + profile → per-subject PaperReadiness rows, on focus)
    today/            # build 11: startTodayItem.ts — a Today item's main action (Today cards + Ready's Next up)
    PrimaryButton.tsx
    AuthInput.tsx
    LoadingScreen.tsx
    EmptyState.tsx
  utils/
    id.ts             # uuid()
    time.ts           # now()
    rhythm.ts         # 2.0 weekly rhythm (replaces the daily streak): computeWeeklyRhythm() → days this
                      # Mon–Sun week / plan study days, cumulative rhythmWeeks (≥3 days) + revisionDays.
                      # Home/Plan/Settings stat, Session popup, share cards, streak_3/7/30 badges
                      # (ids kept, re-based, sticky once seen). No loss aversion: nothing resets on a missed day.
    sessionDone.ts    # buildCheckinIndex(attempts), isSessionDone(session, idx), datesAllDone(): a plan
                      # session is done only if its topic was checked in ON the session's date (not
                      # "has a confidence": the rolling plan brings rated topics back). Plan, Home, week badges.
    weeklyCard.ts     # weekStartOf, weeklyCardWindow, computeWeeklyStats ("turned green" = latest 4–5 this week, <4 before)
    reviewPrompt.ts   # maybePromptOnRhythm(rhythmWeeks ≥ 2), maybePromptOnNailedIt(conf, total)
    catalog.ts        # getTopicWeight(name) → 1|2|3, getEstimatedMinutes(name) → number
    readiness.ts      # 2.0 PURE: readiness = Σ(weight×conf/5)/Σweight per paper (unchecked = 0), coverage,
                      # colour bands (<20/<40/<60/<80/≥80 = confidence colours), subjectReadiness(),
                      # pickReviseWeakest() ((1−readiness) × 1/(1+days/14); no date = 0.15), nextExam(),
                      # topicsForPlan() (drops topics only in hidden papers). Nothing stored.
    examDates.ts      # 2.0 PURE: getPaperDate (own paperId wins; no paperId or 'all' = subject-wide, 1.x
                      # format), planExamDatesFromProfile() (earliest upcoming per subject → generatePlan;
                      # identical for old data), setPaperDate() (expands an old subject-wide date on first
                      # per-paper edit), topicAwarePapersFor(topics) (papers as the student has them),
                      # examDatesForEndOfExams() ("exams over" only when every visible paper is dated
                      # and past; else [] → reminders/weekly summary/Ready "all done" never fire early)
    subjectDisplay.ts # 2.0: subjectDisplayName ("AQA Chemistry" → "Chemistry"), boardShort, isInternationalSubject
    fastLane.ts       # computeFastLane(), getActiveFastLaneIds() — detects stuck topics
    balance.ts        # computeBalanceWarning() — neglected/skewed subject detection
    sessionTimer.ts   # useSessionTimer(durationSeconds) hook + formatTime()
                      # NOTE: SessionScreen does NOT use useSessionTimer — it has its own
                      # fully-inlined timer (see Session screen section below)
    intentionPlaceholders.ts  # getIntentionPlaceholder(topicName) → string
  notifications/
    messages.ts           # PLANNED_REMINDERS, GENERIC_REMINDERS, BACKOFF_REMINDER, EXTRA_REMINDERS,
                          # WEEKLY_SUMMARY(_GREEN), WEEKLY_FRESH_START — no streak/shame copy (Children's Code)
    revisionTips.ts       # getTipForSession(confidence, isFastLane, topicId) → string
  types/
    badges.ts         # BadgeId union, BadgeTier, BadgeDefinition, BADGE_CATALOG, BADGE_BY_ID
  services/
    badges/
      badgeService.ts # computeEarnedBadges(), checkForNewBadges(), markBadgesSeen(), markProgressShared()
  components/
    share/
      shareCard.ts          # shared ViewShot + Share.share() helper
      TopicNailedCard.tsx   # confidence-5 branded share card
      SubjectClearedCard.tsx# subject cleared branded share card
      BadgeUnlockCard.tsx   # badge unlock branded share card
      WeeklyCard.tsx        # weekly "show someone" card (topics turned green); Home Sun/Mon + weekly notif tap
  themes/
    index.ts / default.ts / types.ts   # one theme (defaultTheme), INK, FONT. No dark mode
  constants/
    palette.ts        # TILE_PALETTE (12 entries)
    readinessCopy.ts  # 2.0: all Ready / Exam detail / Exam dates strings (product's R2 copy)
```

---

## Key types

```ts
// models.ts
ExamDate = { subjectId: string; paperId?: string; date: string }  // ISO date; no paperId = whole subject (1.x)
UserProfile = { examLevel, examDates?: ExamDate[], hiddenPaperIds?: string[], createdAt, updatedAt, ... }
              // hiddenPaperIds: paperKey() = `${subjectId}:${paperId}` ("I don't sit this paper/unit")

Subject = { id, name: "<Board> <Subject>", examLevel, boardUnconfirmed?: boolean, createdAt, updatedAt }
              // boardUnconfirmed: added via "Not sure yet"; absent = confirmed (no migration)

// data/paperMap.ts (2.0)
Paper = { id, name, short, durationMins?, topics: string[] | 'ALL' }
Topic = { id, subjectId, name, confidence?: 0|1|2|3|4|5, lastPracticedAt?, createdAt, updatedAt }

// plan.ts
PlanConfig   = { durationDays: 30|60|90, subjectIds, topicsPerDay: 1|2|3|4, topicOrder, studyDays: number[] }
               // studyDays: Mon=0 … Sun=6, default [0,1,2,3,4] (Mon–Fri)
               // generatePlan() also accepts: attempts?, examDates? for fast-lane + pressure mode
PlanSession = { id, date, subjectId, topicId, title, status: 'PLANNED'|'DONE', createdAt, updatedAt }
WeeklyPlan   = { id, weekStart, sessionsPerDay, sessions, createdAt, updatedAt, ... }

// practice.ts
PracticeAttempt = { id, subjectId, topicId, ts, confidence: 1|2|3|4|5, note? }
```

---

## Navigation map

```
RootNavigator
├── AuthNavigator (not logged in)
│   ├── Login
│   ├── SignUp
│   ├── ForgotPassword
│   └── PasswordResetConfirmation
├── OnboardingNavigator (logged in, onboarding not done) — 3 steps
│   ├── OnboardingExamLevel   ← step 1: app icon + exam level cards with subject/topic counts
│   ├── OnboardingSubjects    ← step 2: subject first, then board (SubjectBoardPicker)
│   └── OnboardingConfirm     ← step 3: completes onboarding, calls setOnboardingDone + refreshOnboarding
└── TabNavigator (logged in + onboarded)
    ├── Home ("Ready") → HomeNavigator
    │   ├── HomeMain  ← params: { weeklyCard?: nonce } opens the weekly card
    │   └── ExamDetail  ← params: { subjectId, paperId }  (paperId 'all' = Whole subject)
    ├── Plan
    ├── Practice ("Subjects") → PracticeNavigator: PracticeHome { subjectId? }, Session { topicId, subjectId,
    │                           returnTo?: 'Plan'|'Home' }, Blurts
    └── Settings → SettingsNavigator
        ├── SettingsHome (headerShown: false)
        ├── EditSubjects
        ├── PlanSettings
        ├── Paywall
        ├── ChoosePlan
        ├── Analytics
        ├── ExamDates  ← params: { subjectId?, paperId?, fromExamDetail? } (opens that paper's picker;
        │               back returns to Exam detail)
        └── Logs
```

**Tab press behaviour:**

- **Settings** tab always resets to SettingsHome via `tabPress` listener (`e.preventDefault()` + `navigate('Settings', { screen: 'SettingsHome' })`). Back button uses `canGoBack()` guard — navigates to SettingsHome if stack has no history.
- Labels: Home route shows "Ready", Practice route shows "Subjects".
- **Practice** tab always resets to PracticeHome via `tabPress` listener (same pattern — prevents landing on a stale Session screen).
- Tab bar is hidden on the Session screen via `getFocusedRouteNameFromRoute(route) === 'Session'`.

---

## Core behaviours & rules

### Exam readiness (2.0, pre-beta) — spec `org/specs/2.0-readiness.md`, copy `org/specs/2.0-readiness-copy.md`

- Ready (Home): title, rhythm + next exam lines, two-line **Revise weakest** button ABOVE the panes
  ("Top up your weakest" when every paper ≥ 80%), add-dates nudge / all-exams-done card, one pane per
  subject (TILE_PALETTE; vertical bar per paper, "%" above, short + countdown below; single-paper panes
  compact), one-line Today card.
- 0% with nothing checked in = grey track, muted "0%" (never a red bar). Countdowns are neutral colour.
- Copy uses the subject without its board (`subjectDisplayName`). No emoji on these screens.
- Hidden papers: out of Ready, Revise weakest, plan generation (`topicsForPlan`), plan exam pressure
  and reminders' last-exam date. Un-hide from Exam detail or Exam dates ("Hidden · Show").
- PostHog (ids/buckets only): `readiness_home_viewed {subjects, papers_with_dates}`,
  `exam_detail_opened {paper_id, readiness_bucket}`, `revise_weakest_tapped {source}`, `paper_date_set {paper_id}`.
- Plan generation (rolling + PlanSettings) gets `planExamDatesFromProfile` + `topicsForPlan` input.

### Confidence levels (pre-beta: a rating is only "felt n/5")

- Topics seeded with `confidence: 0` (never checked in)
- `0` = not touched — no bars, "Not checked in" label
- `1–5` = checked in — bars, colour pill, last-practiced date shown in sheet
- Practice sheet shows `lastPracticedAt` date (italic muted text) when previously checked in
- Practice sheet pre-selects existing confidence; `null` for unchecked (user must pick before saving)
- After check-in: celebration overlay fires for every confidence level (level-specific emoji, message, holdMs)
  - Levels 1–2: "Need more help? Find past questions →" link shown if past paper URL exists
  - Navigation back to `returnTo` tab fires AFTER celebration animation completes (via onComplete callback)

### Subject limits by plan

- Subjects are NOT a Plus feature (founder decision 2026-11-28)
- GCSE: up to 15 for everyone (warning at 12)
- A-Level: up to 5 for everyone
- Hard cap enforced in both `OnboardingSubjectsScreen` and `EditSubjectsScreen`

### Subject picker: subject first, then board (2.0) — spec `org/specs/2.0-onboarding.md`

- One shared component, `components/subjects/SubjectBoardPicker.tsx`, used by onboarding step 2
  ("What are you studying?") AND Settings → Edit subjects. Pure logic in `subjectPicks.ts` (unit-tested).
- One alphabetical list of subjects with no board names, a search field (aliases incl. "ial"; search
  text is never sent to analytics) and the level's Popular six (`POPULAR_SUBJECTS`).
- Tapping a subject opens `BoardSheet` with only the boards we have for it (AQA · Edexcel · OCR ·
  Pearson Edexcel International, A-Level only). One board → selected straight away, no sheet
  (Accounting = IAL only → sheet always, no "Not sure yet").
- "Not sure yet" picks `DEFAULT_BOARD[level][subject]` and stores `Subject.boardUnconfirmed: true`.
  Chip shows "AQA · to confirm"; Ready's pane caption shows "AQA · board?" (tap → Edit subjects).
  Confirming the board in Edit subjects keeps the id and clears the flag.
- Stored names don't change ("<Board> <Subject>"), so no migration. Legacy unbranded A-Level names
  ("Physics", "Math") show as their subject's selected row (`legacyDisplaySubject`).
- Caps unchanged: GCSE 15 (warn on the 12th), A-Level 5.
- **Edit subjects Save (`diffSubjects`)**: same name = same subject (id, topics, check-ins kept).
  Changing a board (incl. legacy → board) is a **switch** = remove + add with a new id and fresh topics,
  behind a confirm when there is data, a plan entry or exam dates to lose. A switch drops only the old
  subject's **future PLANNED** sessions (past/DONE stay as history) and its plan subjectId. Removing a
  subject outright is still blocked while it is in the active plan. On Save, exam dates and hidden papers
  of gone subjects are dropped; a switch carries a subject-wide date over (`cleanProfileForDiff`).
- Analytics: `onboarding_board_sheet_shown {subject, level}`, `onboarding_subject_picked {subject,
board, not_sure}` (catalogue display names only). No `subject_board_changed` event (founder pending).

### Subject tile palette

```
Index 0:  bg #FAEEDA  text #633806    Index 6:  bg #FEF9C3  text #854D0E
Index 1:  bg #FBEAF0  text #72243E    Index 7:  bg #F3E8FF  text #5B21B6
Index 2:  bg #E6F1FB  text #0C447C    Index 8:  bg #FCEBEB  text #A32D2D
Index 3:  bg #EEEDFE  text #3C3489    Index 9:  bg #E0F2FE  text #075985
Index 4:  bg #EAF3DE  text #27500A    Index 10: bg #F0FDF4  text #166534
Index 5:  bg #E1F5EE  text #085041    Index 11: bg #FFF7ED  text #9A3412
```

### Confidence bar colours (levels 1–5)

`['#E24B4A', '#EF9F27', '#FAC775', '#97C459', '#1D9E75']`

### Plan → Practice deep-link (pre-beta)

- `tabNav.navigate('Practice', { screen: 'Session', params: { subjectId, topicId, returnTo: 'Plan'|'Home' } })`
- Notification taps use the same route via `navigationRef` (`src/navigation/navigationRef.ts`), handled in
  `RootNavigator` (cold start + live). Never navigates while a Session is focused.
- `returnTo` navigation only fires when `openedFromPlanRef.current === true` (set by auto-open effect, cleared by manual openSheet)

### Storage keys (`src/services/storage/keys.ts`)

```
NE_PROFILE_V1       NE_SUBJECTS_V1      NE_TOPICS_V1
NE_ONBOARDING_DONE  NE_STORAGE_VERSION  NE_LOGS_V1
NE_ATTEMPTS_V1      NE_PLAN_V1          NE_PLAN_SETTINGS_V1
NE_NOTIF_SETTINGS_V1   NE_REVIEW_PROMPTED   NE_WEEKLY_GOAL_V1 (deprecated — no longer written)
NE_BADGES_SEEN_V1   NE_PROGRESS_SHARED   NE_REMINDER_STATE_V1 (1.8: reminder fire times for back-off)
NE_BLURTS_V1 (2.0)  NE_PERCENT_NOTE_SEEN_V1 (build 11, no longer read)   NE_READY_NOTE_V2 (build 17)
Device-level, outside STORAGE_KEYS: NE_WALKTHROUGH_V2_DONE (build 11), NE_READY_TOUR_V2_DONE (build 14), theme
```

`NE_PLAN_SETTINGS_V1` stores `PlanConfig` including `studyDays`. Weekly goal is derived at runtime as `topicsPerDay × studyDays.length` — not stored separately.

### Build environments

- `APP_ENV` (eas.json profile env) → `extra.appEnv`. `development`/`production` use the production Firebase
  project. `staging` = eas profile `qa-simulator` only: Firebase project `nailexams-staging`, bundle id
  `com.gurolerdogan.nailexams.staging`, name "NailExams (QA)", no PostHog, no submit profile.
  `app.config.ts` throws if staging has placeholder/non-staging Firebase values or a non-staging build
  points at a staging project. Founder setup: `org/qa/staging-setup.md`.

### Notifications ("kind rhythm", 1.8; naming, rest days and activity changed, see the beta section)

- **Main reminder**: rolling one-shot `DATE` triggers `ne-main-0…9` for the next 10 days. Rules are pure
  functions in `reminderSchedule.ts` (unit-tested): names that day's planned topic ("Tonight: Quadratics
  (Maths)"), else generic; fires at the learned usual check-in time (median first check-in per day over
  28 days, ≥3 days, default 18:00, clamped 07:00–21:30); skips today after a check-in and plan rest days;
  after 2 delivered with no check-in → every other day with one kind "every other day for now" message;
  last reminder is the evening **before** the last exam (nothing on/after exam day). On/off in Settings
  (`mainEnabled`, default true, no migration) — the same toggle also controls the weekly summary. The row
  reads iOS permission: denied → "Off — notifications are blocked in iOS Settings", tap opens Settings
  (`src/utils/reminderRow.ts`).
- **Rebuilt** on app open, on background, after every check-in (`onAttemptSaved` in practiceStorage, wired
  in App.tsx — SessionScreen is not touched), and once signed in + onboarded (RootNavigator). Cancelled on
  sign-out and whenever the user isn't onboarded (`canSchedule()` also requires `getOnboardingDone()`).
  A student who stops opening the app gets ~6 reminders over 10 days, then silence (by design).
- **Extra reminder**: rolling one-shots `ne-extra-0…9` at the user-chosen time (`buildExtraSchedule`), same
  day rules as the main one (check-in, rest days, exams, back-off); skipped if it equals the main time.
  Native `DateTimePicker` spinner (minuteInterval=5 iOS). Old repeating `ne-extra-reminder` is cancelled.
- **Weekly summary**: one-shot `DATE`, next Sunday 8pm, counts computed for the week it lands in; zero
  week → "New week, fresh start". Tap opens the weekly card.
- **9pm streak nudge**: removed (loss aversion). Legacy ids `ne-mandatory-reminder`/`ne-streak-nudge` are
  always cancelled.
- Tap → `notification_opened` with `{ type }` only (`reminder|weekly|extra|unknown`).
- Content `data` carries `{ type, topicId?, subjectId? }` — stays on device, never sent to analytics.
- All use `SchedulableTriggerInputTypes` enum (no `as any` casts)

### Theme

One theme only (founder, Dec 2026): Neon, Soft Focus and Dark Terminal were removed. An old saved choice
(`NE_THEME_V1`) is ignored.

### Admin accounts

`SettingsScreen.tsx` has `ADMIN_EMAILS = new Set(['gurolerdogan@gmail.com'])`.
Admin users see "View logs" row in the Account section.

### Session screen timer (critical — do not rewrite without reading this)

`SessionScreen.tsx` has a fully **inlined** timer — it does NOT use `useSessionTimer`. This was
necessary because React 19.1 + React Native 0.81 + Fabric defers `setState` calls from
`setInterval` and never flushes them to the screen while the app is idle in the foreground.

**Architecture:**

- `timerAnim` — a single `Animated.Value` counting from `durationSeconds` to `0`.  
  Started with `Animated.timing(..., { easing: Easing.linear, useNativeDriver: true })`.  
  Runs entirely on the UI thread; JS is not involved after `.start()`.
- `digitYs` — four derived animated values (M-tens, M-ones, S-tens, S-ones), each computed
  via `Animated.modulo / .divide / .subtract / .add / .interpolate` from `timerAnim`.  
  Each column holds a stable digit for its full period and rolls for exactly 1 second _after_
  the ones-column wraps (mechanical odometer style). All native-driver-compatible.
- `colonAnim` — `Animated.loop` on opacity, also native driver, for the blinking colon.
- `setInterval` (1 s) — only needed to detect `remaining <= 0` and call `setPhase('checkin')`.
  All visual display is driven by the native animation, not the interval.
- `AppState` listener — when app returns from background, stops the native animation and
  restarts it from the wall-clock-accurate remaining time, recomputed from the countdown's anchor
  (`pausedRemaining.current - (Date.now() - startTimeRef.current)`). Not `currentRemaining - elapsed`:
  while merely `inactive` (Control Center) JS keeps ticking, so that counted the time twice (fixed 2.0).
- Pause/resume: `timerAnimComp.current.stop()` freezes the native animation; `startTickFrom`
  restarts it with `Animated.timing(timerAnim, { toValue: 0, duration: remaining*1000 })`.

**Why this is hard:**  
Seven other approaches were tried (useState, RAF, Animated.Value+interval, setNativeProps,
useSyncExternalStore, Animated.timing duration:0, Animated.timing duration:200) — all failed
because Fabric only flushes JS-originated commits when a native event (touch, AppState) arrives.
The single long-running native animation is the only mechanism that bypasses this entirely.

---

### "Prove it" check-in (2.0) — `SessionScreen.tsx`

- Phases after the timer: `checkin` (rate 1–5) → `blurt` (type and/or photo, **no countdown**) →
  `mark` (self-mark `most | some | not_much` against own notes) → `reveal` ("You said X. Your page
  says Y." with two confidence pills + "We picked Y from your page. Tap to change it.") → save.
  One-tap save ("Just save my rating") stays on `checkin` and `blurt`. The free note sits collapsed
  under the blurt. On the blurt path the level celebration is skipped (the reveal is the moment);
  level 5 and subject-cleared keep theirs (they carry Share). Idle "Prove it now (about 3 min)"
  replaces "Skip timer…" while blurting is on. Copy source: `org/specs/2.0-copy-review.md`.
- Suggested confidence: `utils/selfMark.ts` `suggestConfidence(felt, mark)` clamps felt into a band
  (most 4–5, some 2–3, not much 1–2). Student can override on the reveal. Topic + attempt get the saved value.
- AppState: `pickerOpenRef` makes the timer's AppState handler ignore the camera/photo sheet;
  leaving `running` clears `bgTimeRef`. Nothing else in the timer changed.
- Kill switch: PostHog flag `blurt_enabled` (`services/analytics/featureFlags.ts`), **fail-open**:
  ON unless PostHog explicitly returns false (SDK persists last flags). Off → the pre-2.0 check-in
  (rate + note + save). Flags load after `identify(uid)` only, `setDefaultPersonProperties: false`,
  `sendFeatureFlagEvent: false`.
- Analytics: `practice_checkin_saved` payload comes from `services/blurt/checkinEvent.ts`
  `buildCheckinPayload()` (allow-list: subjectId, topicId, confidence, noteLen, `checkin_method`
  tap|typed|photo, `selfMark`). **Never** pass blurt text, photo names or URIs to `logEvent`.

### Blurt storage (2.0)

- Metadata: `NE_BLURTS_V1` (`services/storage/blurtStorage.ts`, type `types/blurt.ts`), capped at 2000.
  Never stored on `PracticeAttempt`.
- Photos: `documentDirectory/blurts/<uid>/<blurtId>.jpg` (`services/blurt/blurtFiles.ts`). Store the
  **file name only**; resolve with `photoUri()` (container path changes across updates/restores).
- Processing: `services/blurt/blurtPhoto.ts` — longest edge ≤ 1600, JPEG 0.7, picker's raw cache copy deleted
  in a `finally` (also when re-encoding fails).
- `wipeAll()` and `wipeAllForUser(uid)` delete the user's blurts folder.
- Viewer: `screens/BlurtsScreen.tsx` (Practice stack route `Blurts`: all / `subjectId` pack / `topicId` history).

### Auto-rolling plan (2.0, pre-beta: no longer called) — `services/plan/rollingPlan.ts`

- `ensureRolledPlan()` regenerates **tomorrow → plan end** once a day (app foreground, PlanScreen focus)
  and after every check-in (`force`). Past days and today are kept; today's topics aren't repeated tomorrow.
- Always call it through `services/plan/rollAndReschedule.ts` (roll, **then** `rescheduleAll()`), so future
  named reminders match the rolled plan. App.tsx (foreground), SessionScreen (after save, forced),
  PlanScreen (focus, rebuild only if it rolled).
- Due weak (conf ≤ 3) and blurt-gap topics (`computeResurfaceIds`) open each study day via
  `generatePlan({ resurfaceIds })` (every other study day at 1 topic/day).
- **Never touches manual plans**: `WeeklyPlan.mode === 'manual'` (or legacy `topicsPerDay === 0`).
  The save re-checks the stored plan's id and mode first.

## Plus features gated (`PlusContext.usePlus()`; all free while `BETA_ALL_FREE`)

| Feature                                            | Free         | Plus              |
| -------------------------------------------------- | ------------ | ----------------- |
| GCSE / A-Level subjects                            | up to 15 / 5 | up to 15 / 5      |
| Topic notes                                        | ✓            | ✓                 |
| Share cards (topic nailed, subject cleared, badge) | ✓            | ✓                 |
| Plan duration                                      | 30 days      | 30 / 60 / 90 days |
| Manual planning                                    | ✗            | ✓                 |
| Analytics screen (incl. progress image share)      | ✗            | ✓                 |

Upgrade copy (Home promos, Paywall, Settings banner) must only claim the Plus-only rows above.

`PLUS_GATE_BYPASS = Constants.appOwnership === 'expo'` — Expo Go always gets Plus for testing.
`isRevenueCatConfigured()` returns false in Expo Go (no RC native module).

---

## Important conventions

- Read file before editing — never guess contents
- All screens: `StyleSheet.create`, functional components with hooks
- Main screen background: `theme.colors.screenBg` (from ThemeContext)
- Auth/onboarding: `#FFFFFF`
- Primary button: `backgroundColor: theme.colors.buttonPrimaryBg`, `borderRadius: theme.radii.button`, `paddingVertical: 15+`
- No class components. No styled-components.
- `SubjectGrid.tsx` is legacy — use inline tile grids with TILE_PALETTE
- Privacy policy URL: `https://gurolerdogan.github.io/NailExams/privacy`
- Terms of Use URL: `https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`

---
name: release
description: NailExams iOS release checklist — preflight checks, version bump, develop→main merge, tag, EAS production build, and App Store submission. Use when the founder says "release", "ship a new version", "cut 1.x", or asks if the app is ready to ship. Owned by the cto agent.
---

# Release (iOS only)

Android is on hold (see `org/DECISIONS.md`). Do not build or submit Android.

**Stop and ask the founder before every step marked 🔒.** Never skip a failed check to keep going.

## 0. Decide the version

- Current version: `version` in `app.config.ts`. Build number is managed remotely by EAS
  (`appVersionSource: "remote"`, `autoIncrement: true` on production) — don't touch it.
- Patch (1.7.0 → 1.7.1) = fixes only. Minor (→ 1.8.0) = new features. Ask the founder if unsure.

## 1. Preflight (on `develop`)

Run all of these. Every one must pass. The only exception is a founder waiver for this exact version recorded in `org/DECISIONS.md`
(e.g. 1.7.1 skips `format:check`); say in your report which check was waived.

```bash
git status                 # working tree clean, on develop
git fetch && git status    # develop up to date with origin
npm run typecheck
npm run lint
npm run format:check
npx expo-doctor            # native deps aligned with the SDK
```

Then check by reading the code:

- No `__DEV__` overrides left in that fake data (e.g. streak overrides in `HomeScreen.tsx`).
- `PLUS_GATE_BYPASS` in `src/context/PlusContext.tsx` is still gated on `Constants.appOwnership === 'expo'` only.
- No new secrets or `.env*` files staged.
- `TASKS.md` "Blocking — must ship before release": anything iOS-relevant still open? Report it.

## 2. Release notes

Write user-facing "What's New" text from `git log <last-tag>..develop --oneline`.
Follow `org/BRAND_VOICE.md`: short, specific, no jargon. Max ~4 lines.
Show it to the founder.

## 3. Bump and commit (on `develop`)

- Update `version` in `app.config.ts`.
- Update "current version" in `CLAUDE.md` and `org/ROADMAP.md`.
- Commit: `chore: bump version to X.Y.Z`.

## 4. 🔒 Merge to main and tag

Only after the founder says go:

```bash
git checkout main && git pull
git merge --no-ff develop -m "chore: release vX.Y.Z"
git tag vX.Y.Z
git push origin main --tags
git checkout develop
```

## 5. 🔒 Production build

```bash
eas build --platform ios --profile production
```

Run it in the background; it takes a while. Report the build URL and status. If it fails, read the
logs, fix on `develop`, and restart from step 1.

## 6. 🔒 Submit

```bash
eas submit --platform ios --profile production --latest
```

The founder finishes in App Store Connect: What's New text, screenshots if changed, submit for review.
You can't do that part and shouldn't try.

## 7. After

- Add a line to `org/DECISIONS.md` only if the release involved a decision (e.g. shipping with a known issue).
- Tell growth the release is out so they can update the listing and content.

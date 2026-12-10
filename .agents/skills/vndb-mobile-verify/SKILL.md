---
name: vndb-mobile-verify
description: >-
  Verify code changes in the vndb-mobile Expo SDK 56 / React Native 0.85 /
  TypeScript 6 app. Use before finishing any feature, refactor, dependency
  update, or bugfix in this repository.
---

# `vndb-mobile` Verification Runbook

Follow these checks in order before claiming a change is complete.

## 1. Expo SDK 56 Rule Check (`AGENTS.md`)

Whenever adding/updating Expo packages, `app.json` plugins, or native/Expo APIs:
- Consult the exact versioned docs at `https://docs.expo.dev/versions/v56.0.0/` before writing code.
- Install Expo-compatible versions with `npx expo install <pkg>` rather than raw `npm install`.

## 2. Dependencies & Project Health

If `node_modules/` is missing:
```bash
npm ci
```

If `package.json` or `app.json` changed, run:
```bash
npx expo-doctor
```

## 3. Strict TypeScript Check (Required on Every Code Change)

`tsconfig.json` extends `expo/tsconfig.base` with `"strict": true` on TypeScript ~6.0:
```bash
npx tsc --noEmit
```
Must exit with code `0` and zero errors.

## 4. Automated Tests (When Present)

If a test script exists in `package.json` (e.g., Jest + React Native Testing Library):
```bash
npm test -- --watchAll=false
```
Ensure new parser/formatter/component behavior has passing coverage.

## 5. VNDB API Smoke Check (When `src/api/vndb.ts` Changes)

Test modified filters or field projections against live Kana API v2 (when outbound access to `api.vndb.org` is available):
```bash
node .agents/skills/vndb-kana-api/scripts/query-vndb.mjs vn \
  --filters '["id","=","v11"]' \
  --fields 'id,title,rating,image{id,url,sexual,violence}' \
  --results 1
```

## 6. Web Bundle / UI Verification (When Screens or Navigation Change)

To catch Metro bundling or runtime issues without needing a mobile simulator:
- **Static web bundle check**:
  ```bash
  npx expo export --platform web
  ```
  (Remove `dist/` if untracked, though `dist/` is gitignored.)
- **Interactive UI smoke check** (when visual inspection is needed):
  Start `npx expo start --web --port 8081` as a background daemon and use the browser subagent to inspect `http://localhost:8081` for console errors, layout issues, and Safe Mode / navigation flows.

## Completion Checklist

- [ ] `npx tsc --noEmit` passed with 0 errors
- [ ] Relevant Expo SDK 56 docs checked (if Expo/native APIs touched)
- [ ] `npx expo-doctor` passed (if deps/`app.json` changed)
- [ ] Tests / web export / API smoke check verified for the scope of the change
- [ ] `git diff` reviewed — no stray debug logs, hardcoded tokens, or temporary edits to `test-api.js`

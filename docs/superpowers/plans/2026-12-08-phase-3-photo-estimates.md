# Phase 3: Photo Estimates and Cloud Copy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fill Add food from a photo or note, and keep an automatic cloud copy of the log that one tap restores.

**Architecture:** A Cloudflare Worker in `server/` calls Claude and owns a D1 database. On the phone, SQLite triggers record every change in a `waiting` table, so no save function can forget to; `sync.ts` uploads those rows and clears them once confirmed.

**Tech Stack:** Expo 58, expo-sqlite, expo-image-picker, expo-image-manipulator; Cloudflare Workers, D1, wrangler 4, `@anthropic-ai/sdk` 1.x.

**Spec:** `docs/superpowers/specs/2026-12-08-phase-3-photo-estimates-design.md`

## Global Constraints

- Logging works offline; saving never waits for the network.
- Phone database goes from version 3 to 4 in one transaction, never wiping.
- The Claude key exists only as a Worker secret. Photos are never stored or logged.
- Model `claude-opus-5-5`, `output_config.effort: 'low'`, structured output. Omit `thinking` and `tool_choice`.
- Expo Go must still run the app: add packages only with `npx expo install`.
- No comments except a one-line non-obvious why. No nested ternaries. Test names are placeholders; expectations compare named keys.
- Commit per task, no push, no AI attribution.
- Checks: `npm test` and `npx tsc --noEmit` at the root; `npm test` and `npx tsc --noEmit` in `server/`.

## Review Focus

1. Worker deployed without its secret set: every request gets 401, never open access. (Task 1)
2. Estimate cancelled, answer arrives late: the form must not change. (Task 2)
3. Entry edited or deleted while its upload is in flight: it stays waiting. (Task 5)
4. A delayed duplicate upload arrives after a delete: the Entry stays deleted. (Task 4)
5. Cloud restore receives a bad or cut-off answer: the phone's log is untouched. (Task 6)

## What the user must do

Needed before Task 3, not before. Never paste a key or secret into chat.

1. Sign up at dash.cloudflare.com (Free plan, no card).
2. Sign up at platform.claude.com, buy a small prepaid credit, turn automatic top-up off, create an API key.

---

### Task 1: Worker that estimates

**Files:**
- Create: `server/package.json`, `server/tsconfig.json`, `server/wrangler.toml`, `server/src/index.ts`, `server/src/estimate.ts`, `docs/adr/0002-cloudflare-backend.md`
- Test: `server/src/index.test.ts`, `server/src/estimate.test.ts`
- Modify: `package.json` (add `<rootDir>/server/` to `testPathIgnorePatterns`), `tsconfig.json` (`"exclude": ["server"]`), `.gitignore` (`.wrangler/`, `.dev.vars`)

**Interfaces — produces:**
- `type Estimate = { found: boolean; name: string; carbs: number; protein: number; fat: number; grams: number | null; assumptions: string }`
- `parseEstimate(message: Anthropic.Message): Estimate | null`
- `estimate(input: { photo?: string; note?: string }, client: Anthropic): Promise<Estimate | null>`; `photo` is base64 JPEG
- `handle(request: Request, env: Env, client: Anthropic): Promise<Response>`, `type Env = { APP_SECRET?: string; ANTHROPIC_API_KEY: string }`
- `POST /estimate`, header `Authorization: Bearer <secret>`: 200 with Estimate; 400 no photo and no note; 401 bad secret; 502 could not estimate; 404 other paths

Setup: the server has its own `package.json` (`"type": "module"`; deps `@anthropic-ai/sdk`; dev deps `wrangler`, `@cloudflare/workers-types`, `@types/node`, `typescript`; `"test": "node --test src/*.test.ts"`). Node 23 runs TypeScript directly, so imports carry `.ts` and tsconfig sets `allowImportingTsExtensions`, `noEmit`, `erasableSyntaxOnly`, `strict`. `wrangler.toml` sets `compatibility_flags = ["nodejs_compat"]`.

- [ ] **Step 1: Write failing tests** (`node:test`, `node:assert/strict`), with a fake client `{ messages: { create: async (params) => reply } }`
  - no header, wrong secret, and `APP_SECRET` undefined with header `Bearer undefined`: each 401, and Claude is not called
  - `{}` and `{ note: '  ' }`: 400
  - note only: params hold no image block; photo only: one image block with `media_type: 'image/jpeg'`
  - params have `model: 'claude-opus-5-5'` and `output_config.effort: 'low'`
  - `parseEstimate` returns null for `stop_reason` `refusal` and `max_tokens`, broken JSON, a missing Macro, `carbs: -1`, and `found: true` with a blank name
  - `grams: 0` becomes `grams: null`
  - `found: false` is returned with 200
  - client throws: 502
- [ ] **Step 2:** `cd server && npm test`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** System prompt: copy the spec's verbatim. Schema: raw `output_config.format: { type: 'json_schema', schema }`, all fields required, `additionalProperties: false`. `max_tokens: 16000`. Client built in the default export with `timeout: 50_000, maxRetries: 1`. Compare secrets with `timingSafeEqual` over SHA-256 digests from `node:crypto`. Log nothing from the request.
- [ ] **Step 4:** Server tests and type check pass; root `npm test` still passes.
- [ ] **Step 5: ADR** in the style of 0001: why a Worker plus D1 (key off the phone, free, log becomes real data), over cloud-only and daily files; accepted cost is one shared secret in a private build.
- [ ] **Step 6: Commit** `feat: add backend that estimates food`

### Task 2: Estimate on Add food

**Files:**
- Create: `src/data/backend.ts`, `src/data/estimate.ts`, `src/data/photo.ts`, `src/screens/EstimateScreen.tsx`, `.env.example`
- Test: `src/data/estimate.test.ts`, `src/logic/entryForm.test.ts`
- Modify: `src/screens/EntryScreen.tsx`, `app.json`, `package.json`

**Interfaces — produces:**
- `callBackend(path: string, init: { method: 'GET' | 'POST'; body?: unknown; signal: AbortSignal }): Promise<Response>`; throws `NotSetUp` (exported Error class) when either variable is missing. Reads `EXPO_PUBLIC_BACKEND_URL` and `EXPO_PUBLIC_BACKEND_SECRET` by full literal name, since Expo inlines them.
- `requestEstimate(input: { photo?: string; note?: string }, signal: AbortSignal): Promise<{ filling: Filling & { name: string }; assumptions: string } | 'no-food' | 'no-connection' | 'failed' | 'canceled'>`
- `takePhoto()`, `choosePhoto(): Promise<{ uri: string; base64: string } | 'canceled' | 'denied'>`

- [ ] **Step 1: Write failing tests**, mocking `fetch`
  - 200 found: `filling` equals `{ name: 'Eggs on toast', barcode: null, macros: { carbs: 40, protein: 32, fat: 24 }, grams: 310 }`
  - `found: false`: `'no-food'`; fetch rejects: `'no-connection'`; 401, 502, wrongly shaped 200, variables missing: `'failed'`
  - caller aborts, including after the response has begun: `'canceled'`; 60 s pass on fake timers: `'failed'`
  - entryForm: `fillForm` with `grams: null`, then `changeField(form, 'grams', '200')`, leaves Macros unchanged
- [ ] **Step 2:** `npx jest estimate entryForm`. Expected: estimate FAILS; the entryForm test may already pass.
- [ ] **Step 3:** `npx expo install expo-image-picker expo-image-manipulator`; implement the three data files. `photo.ts` resizes only when the long edge exceeds 1024, always re-saves as JPEG at 0.7 with base64. Both camera plugins in `app.json` get the text "Fitmatter uses the camera to scan food barcodes and photograph food."
- [ ] **Step 4:** Tests and type check pass.
- [ ] **Step 5: Screens.** `EstimateScreen` props: `{ photo, note, onPhoto, onNote, onEstimated, onCancel }`. EntryScreen owns `photo` and `note`, so they survive reopening; add mode `'estimate'` and an Estimate button after Scan barcode, only when adding. On success: `setForm(fillForm(filling))`, hide suggestions, clear the error, notice `Assumed: <assumptions>` (none if blank). Estimate is disabled with no photo and a blank note. While waiting: spinner and Cancel, which aborts and stays on EstimateScreen; unmounting aborts too. Exact messages:
  - "No food found, change the photo or note"
  - "No connection, type it in"
  - "Could not estimate, type it in"
  - denied camera: "Allow the camera in Settings, or choose a photo"
- [ ] **Step 6:** `npm test` and `npx tsc --noEmit` pass. Commit `feat: estimate food from a photo or note`

### Task 3: Put it online and try real photos (with the user)

- [ ] **Step 1:** User completes "What the user must do", then runs `! npx --prefix server wrangler login`.
- [ ] **Step 2:** After the user agrees, deploy from `server/`: `npx wrangler deploy`. Expected: prints a `workers.dev` address.
- [ ] **Step 3:** Generate the app secret into `.env.local` without printing it, pipe it to `wrangler secret put APP_SECRET`, and add the address. The user runs `wrangler secret put ANTHROPIC_API_KEY` in their own terminal.
- [ ] **Step 4:** `curl -X POST <address>/estimate` without a secret. Expected: 401.
- [ ] **Step 5:** Restart Expo. User tries 3 real photos, a note alone, and airplane mode. Record cost per estimate from the Console; expected 1 to 2 US cents.

### Task 4: Cloud database

**Files:**
- Create: `server/migrations/0001_log.sql`, `server/src/log.ts`, `server/src/testD1.ts`
- Test: `server/src/log.test.ts`
- Modify: `server/src/index.ts` (add `DB: D1Database` to `Env`, two routes), `server/wrangler.toml`

**Interfaces — produces:**
- `type CloudEntry = { uid: string; name: string; barcode: string | null; macros: { carbs: number; protein: number; fat: number }; grams: number | null; meal: string; day: string; createdAt: number }`
- `POST /changes` body `{ entries: CloudEntry[]; deleted: string[]; goal?: Macros | null }`: 204. Missing `goal` means unchanged; null clears it.
- `GET /log`: `{ entries: CloudEntry[]; goal: Macros | null }`, live rows only, in `created_at` order, ties by `rowid`
- Tables: `entries` (`uid TEXT PRIMARY KEY`, the columns above in snake_case, `deleted INTEGER NOT NULL DEFAULT 0`) and `goal` as on the phone

- [ ] **Step 1: Write failing tests.** `testD1.ts` wraps `node:sqlite` with `prepare().bind().run()/all()/first()` and a transactional `batch()`.
  - upload, then `/log` returns the same Entry and goal; uploading twice leaves one row
  - editing replaces the fields; deleting hides it from `/log`, but the row remains
  - upload, delete, then the same upload again: still deleted
  - goal missing keeps it; null clears it
  - one bad Entry in a batch: 400 and nothing saved
  - both routes without the secret: 401
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3: Implement** with a single `DB.batch`, bound parameters, and an upsert that never touches `deleted`.
- [ ] **Step 4:** Pass. Commit `feat: store a cloud copy of the log`

### Task 5: Remember changes on the phone

**Files:** Modify `src/data/db.ts`, `src/logic/backup.ts`; Test `src/data/db.test.ts`

**Interfaces — produces:**
- in `backup.ts`: `type CloudEntry = BackupEntry & { uid: string }`, `type CloudLog = { entries: CloudEntry[]; goal: Macros | null }`
- `getWaiting(): Promise<{ seqs: number[]; changes: { entries: CloudEntry[]; deleted: string[]; goal?: Macros | null } }>`, at most 40, oldest first
- `confirmSent(seqs: number[]): Promise<void>`, also records the time
- `getBackupStatus(): Promise<{ waiting: number; backedUpAt: number | null }>`
- `restoreCloud(log: CloudLog): Promise<void>`

Version 4: run upgrades in sequence (below 3 to 3, then 3 to 4). The goal table must exist before its triggers.

```sql
ALTER TABLE entries ADD COLUMN uid TEXT;
UPDATE entries SET uid = lower(hex(randomblob(16)));
CREATE UNIQUE INDEX entries_uid ON entries (uid);
CREATE TABLE waiting (seq INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL UNIQUE);
CREATE TABLE backup_state (id INTEGER PRIMARY KEY CHECK (id = 1), backed_up_at INTEGER NOT NULL);
```

Then queue every Entry and the goal, and add triggers: insert, update and delete on `entries`, insert and delete on `goal`, each `INSERT OR REPLACE INTO waiting (uid)` with the Entry's `uid` or `'goal'`. Replacing gives a new `seq`, which is how a change made mid-upload survives `confirmSent`. Every Entry INSERT supplies `lower(hex(randomblob(16)))`, except `restoreCloud`, which keeps the cloud's `uid`.

- [ ] **Step 1: Write failing tests**
  - version 3 with two Entries and a goal: same Entries and ids, two different uids, `waiting: 3`; reopening changes nothing; a failed upgrade leaves version 3
  - versions 0 and 2 also reach 4
  - save, edit, delete, `copyMeal` and `saveGoal` each leave the right change waiting; saving then editing is one change holding the latest values
  - edit after `getWaiting`, then `confirmSent` with the old seqs: still `waiting: 1`; same for delete
  - file `restoreBackup`: old uids in `deleted`, new ones in `entries`; a goal-less file gives `goal: null`
  - `restoreCloud` keeps uids and order, leaves `waiting: 0` and sets `backedUpAt`; it throws and changes nothing if any change is waiting
  - 41 changes: the first batch has 40
- [ ] **Step 2:** `npx jest db`. Expected: FAIL.
- [ ] **Step 3: Implement.** `getWaiting` uses one `LEFT JOIN` query so each Entry and its seq match. `restoreCloud` checks waiting, replaces, then clears `waiting`, all in one transaction.
- [ ] **Step 4:** All tests pass. Commit `feat: remember changes to copy to the cloud`

### Task 6: Sync and restore

**Files:**
- Create: `src/data/sync.ts`
- Test: `src/data/sync.test.ts`, `src/logic/backup.test.ts`
- Modify: `src/logic/backup.ts`, `src/screens/BackupActions.tsx`, `src/screens/Dashboards.tsx`, `src/screens/HomeScreen.tsx`

**Interfaces:**
- Consumes: `callBackend`, `NotSetUp` (Task 2); Task 5's functions; Task 4's routes
- Produces: `parseCloudLog(data: unknown): CloudLog | null`; `sync(): Promise<'done' | 'not-set-up' | 'failed'>`; `lastResult()`; `onSync(listener: () => void): () => void`; `downloadLog(): Promise<CloudLog | 'not-set-up' | 'failed'>`

- [ ] **Step 1: Write failing tests**
  - nothing waiting: `'done'` with no request; 41 waiting: two requests, then `waiting: 0`
  - offline or 500: `'failed'`, still waiting; the next call succeeds
  - 401 or variables missing: `'not-set-up'`
  - Entry edited during the request: sent again in the same `sync`
  - two calls at once share one upload
  - `downloadLog`: invalid JSON, a bad Entry, or a missing uid gives `'failed'`
- [ ] **Step 2:** `npx jest sync backup`. Expected: FAIL.
- [ ] **Step 3: Implement.** One shared running promise, looping until `getWaiting` is empty. Each request times out at 30 s. Never throws. Listeners fire at start and end.
- [ ] **Step 4:** Pass.
- [ ] **Step 5: Screens.** Dashboards calls `sync()` on mount (which covers Entry and goal saves, since they return there) and when the app becomes active; HomeScreen calls it after `copyMeal`. BackupActions, above the file buttons for now, shows:
  - "Last backed up: <day, time>" or "Not backed up yet"
  - "Waiting: 1 change" / "Waiting: N changes", only if any
  - "Backup is not set up correctly" on `'not-set-up'`
  - **Restore from backup:** `sync()`; unless `'done'`, "Could not reach the backup, nothing was changed". Then `downloadLog()`; with no Entries, "The backup is empty, nothing was changed". Otherwise the existing "Replace everything?" alert, then `restoreCloud` and `onRestored`.
- [ ] **Step 6:** All checks pass. Commit `feat: back up to the cloud and restore`

### Task 7: Turn the cloud copy on and prove it (with the user)

- [ ] **Step 1:** User saves a file with the old Back up button **before** running version 4.
- [ ] **Step 2:** After the user agrees: `npx wrangler d1 create fitmatter`, put its id in `wrangler.toml`, `npx wrangler d1 migrations apply fitmatter --remote`, `npx wrangler deploy`. Commit the config.
- [ ] **Step 3:** On the phone, Week shows a time and nothing waiting. `SELECT count(*) FROM entries WHERE deleted = 0` through `wrangler d1 execute --remote` matches the phone's count.
- [ ] **Step 4:** Airplane mode: add, edit, delete; Week counts them; reconnect and reopen; the count clears.
- [ ] **Step 5:** Prove restore on an empty install in the **simulator**, not by deleting the app from the phone: Entries, order and goal match.

### Task 8: Remove the file backup

Only after the user confirms Task 7.

**Files:** Delete `src/data/backupFile.ts`; modify `src/screens/BackupActions.tsx`, `src/data/db.ts`, `src/logic/backup.ts`, their tests, `package.json`, `CONTEXT.md`

- [ ] **Step 1:** Remove the Back up and Restore buttons, `restoreBackup`, `formatBackup`, `parseBackup`, and `expo-document-picker`, `expo-file-system`, `expo-sharing`. Keep Entry validation, used by `parseCloudLog`. Move tests that use `readBackup` to check state onto `getWaiting` or `getEntries`, then remove `readBackup` if only the confirmation's count needs it.
- [ ] **Step 2:** In `CONTEXT.md`, replace "Everything lives on the user's phone." with "The log lives on the user's phone, with a copy in the cloud."
- [ ] **Step 3:** `grep -rE "backupFile|document-picker|expo-sharing|expo-file-system" src app.json package.json` prints nothing; all checks pass.
- [ ] **Step 4: Commit** `feat: remove file backup`

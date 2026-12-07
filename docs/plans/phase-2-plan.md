# Phase 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Log food on one simple screen with live Calories, saved Foods, past days and Log again.

**Architecture:** Calculations are pure, tested files; all SQL stays in `src/db.ts`; screens only show and collect. One `EntryScreen` replaces the Add, Log and Edit screens. Each Entry stores its own numbers and day, and the `foods` table goes.

**Tech Stack:** Expo 58, React Native 0.88, TypeScript, expo-sqlite, Jest. New: `@react-native-community/datetimepicker`.

**Spec:** `docs/superpowers/specs/2026-12-07-phase-2-simple-logging-design.md`, terms in `CONTEXT.md`.

## Global Constraints

- Branch `phase-2` from `main`. One commit per task. Do not push.
- No AI attribution in commits or code.
- Runs in Expo Go. The calendar is the only new dependency; no navigation library.
- Use CONTEXT.md terms in code and UI. Colours come from `useTheme()`.
- No comments unless they give a non-obvious why, in one line. No nested ternaries. No helpers that only wrap a literal.
- Tests compare named keys and use placeholder data.
- Saving keeps the existing pattern: `inFlight` ref, "Could not save, try again", typed values kept.
- Screens with text fields keep `automaticallyAdjustKeyboardInsets` and `keyboardShouldPersistTaps="handled"`.
- A task is done when `npm test` passes and `npx tsc --noEmit` prints nothing.

## Review Focus

1. Upgrading a phone with Phase 1 data, then launching again: nothing lost or converted twice (Task 2).
2. Clearing grams to retype them, "100" to "" to "200": Macros still scale from 100 (Task 1).
3. A scan that finds nothing after the user has typed: typed values stay (Task 1).
4. "Õun" and "õun ": one Food, found by typing "õ"; SQLite ignores case only for A to Z (Task 3).
5. Stepping days across a clock change or year end: no day skipped or repeated (Task 1).

## File Structure

| File | Responsibility | Task |
|---|---|---|
| `src/days.ts` (new) | Calendar-day arithmetic and labels | 1 |
| `src/entryForm.ts` (new) | Form state: filling, scaling, live Calories, checks | 1 |
| `src/db.ts` | All storage, including the upgrade | 2, 3, 5 |
| `src/findFood.ts` (new) | Barcode to Food: own Entries, then Open Food Facts | 2 |
| `src/EntryScreen.tsx` (new) | The one add and edit screen | 2, 3 |
| `src/ScanScreen.tsx` | Camera only | 2 |
| `src/foods.ts`, `src/FoodSuggestions.tsx` (new) | Choosing suggestions; showing them | 3 |
| `src/useDay.ts`, `src/DayBar.tsx` (new) | Which day is shown; arrows and calendar | 4 |
| `src/HomeScreen.tsx`, `src/Dashboards.tsx`, `App.tsx` | Show a day; connect screens | 2, 4, 5 |

Deleted in Task 2: `src/AddScreen.tsx`, `src/LogFoodScreen.tsx`, `src/EditEntryScreen.tsx`.

---

### Task 1: Days and the entry form

**Files:** Create `src/days.ts`, `src/entryForm.ts`. Test `src/days.test.ts`, `src/entryForm.test.ts`.

**Interfaces — Produces:**

```ts
// days.ts: a day is a local 'YYYY-MM-DD' string
dayKey(date: Date): string
dayDate(day: string): Date                      // local midnight
addDays(day: string, count: number): string
dayLabel(day: string, today: string): string    // 'Today', 'Yesterday', else 'Tue 8 Dec'

// entryForm.ts
type Filling = { name?: string; barcode: string | null; macros: Partial<Macros>; grams: number | null }
type EntryForm = {
  name: string; carbs: string; protein: string; fat: string; grams: string
  barcode: string | null
  base: { macros: Partial<Macros>; grams: number } | null   // what grams scale from
  picked: boolean                                           // filled from a suggestion
}
type FormField = 'name' | 'carbs' | 'protein' | 'fat' | 'grams'
emptyForm: EntryForm
fillForm(filling: Filling, picked?: boolean): EntryForm
changeField(form: EntryForm, field: FormField, text: string): EntryForm
setBarcode(form: EntryForm, barcode: string): EntryForm     // scan found nothing
liveCalories(form: EntryForm): number                       // rounded
parseEntryForm(form: EntryForm): { name: string; barcode: string | null; macros: Macros; grams: number | null } | { error: string }
```

- [ ] **Step 1: Write failing day tests.**
  - `dayKey(new Date(2026, 0, 5, 23, 59))` is `'2026-01-05'`, and `dayKey(dayDate(d))` is `d`.
  - `addDays('2026-12-31', 1)` is `'2027-01-01'`. Stepping forward and back over `2026-03-29` and `2026-10-25` gives the neighbouring dates.
  - With today `'2026-12-09'`: `'2026-12-09'` → `'Today'`, `'2026-12-08'` → `'Yesterday'`, `'2026-12-07'` → `'Mon 7 Dec'`.
- [ ] **Step 2: Write failing form tests.** `oats = { name: 'Oats', barcode: '123', macros: { carbs: 60, protein: 13, fat: 7 }, grams: 100 }`:
  - Live Calories: 80 / 269 / 77 → 2089; carbs `'100'` alone → 400; `'abc'` counts as 0; `'62,5'` carbs → 250.
  - Fill oats, grams `'200'` → fields `'120'`, `'26'`, `'14'`.
  - Fill oats, grams `''` then `'200'` → same; while blank or `'0'`, Macros do not change.
  - Fill oats, grams `'3'`, then `'100'` → `'60'`, `'13'`, `'7'` (no rounding drift).
  - Fill oats, carbs `'80'`, grams `'50'` → `'40'`, `'6.5'`, `'3.5'`.
  - Empty form, carbs `'60'`, grams `'50'` → carbs stays `'60'`.
  - Filling without fat leaves fat `''`, also after scaling.
  - `setBarcode` after typing keeps every typed field.
  - Renaming drops the barcode only when `picked`.
  - Parsing: blank Macros → 0; blank grams → `null`; 80 / 269 / 77 is valid. Errors: blank name `'Name is required'`; `'abc'` or `'-1'` `'Macros must be numbers of 0 or more'`; all blank or 0 `'Enter at least one Macro'`; grams `'0'` or `'abc'` `'Grams must be more than 0'`.
- [ ] **Step 3: Run** `npm test -- days entryForm`. Expected: FAIL, modules not found.
- [ ] **Step 4: Implement both files.** Use `nonNegative` and `parseGrams` from `validate.ts`, `calories` from `macros.ts`. Filled and scaled numbers round to 0.1. Changing a Macro sets `base` to the current Macros and grams, or `null` without valid grams.
- [ ] **Step 5: Run** `npm test && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: add day and entry form calculations`.

---

### Task 2: One screen, independent Entries

**Files:** Create `src/findFood.ts`, `src/EntryScreen.tsx`. Modify `src/db.ts`, `src/streak.ts`, `src/week.ts`, `src/validate.ts`, `src/ScanScreen.tsx`, `src/HomeScreen.tsx`, `src/WeekScreen.tsx`, `src/Dashboards.tsx`, `App.tsx`. Delete the three old screens. Test `src/db.test.ts`, `src/findFood.test.ts`, and the streak, week and validate tests.

**Interfaces — Consumes:** Task 1. **Produces:**

```ts
// db.ts
type Food = { name: string; barcode: string | null; macros: Macros; grams: number | null }
type NewEntry = Food & { meal: Meal; day: string }
type Entry = NewEntry & { id: number }
saveEntry(entry: NewEntry): Promise<void>
updateEntry(id: number, entry: Omit<NewEntry, 'day'>): Promise<void>
deleteEntry(id: number): Promise<void>                  // unchanged
getEntries(day: string): Promise<Entry[]>               // last logged first
getEntriesSince(day: string): Promise<{ day: string; macros: Macros }[]>
getLoggedDays(): Promise<string[]>
getFoodByBarcode(barcode: string): Promise<Food | null> // last logged

streak(days: string[], today: string): number
weekSummary(entries: { day: string; macros: Macros }[], now: number): { kcal: number[]; average: Macros | null }
findFood(barcode: string): Promise<Filling | 'not-found' | 'unavailable'>
EntryScreen props: { day: string; entry?: Entry; onDone: () => void; onCancel: () => void }
```

- [ ] **Step 1: Write the failing upgrade test.** Build the version 2 tables from today's `db.ts`, with a goal and Oats (barcode `'123'`, 60 / 13 / 7 per 100g) logged as 40g lunch on 9 March 2026 at 23:30. After `launch()`, `getEntries('2026-03-09')` matches `{ name: 'Oats', barcode: '123', grams: 40, meal: 'lunch' }` with Macros close to 24 / 5.2 / 2.8, and the goal is unchanged. Launch again: still exactly one Entry with the same values.
- [ ] **Step 2: Rewrite the storage tests for the new functions.** Keep the retry, old-table wipe and goal tests. Replace the Food tests with:
  - Editing one of two Oats Entries leaves the other, and its own day, unchanged.
  - `grams: null` saves and loads.
  - An Entry saved for `'2026-03-08'` on 10 March is in that day and in `getLoggedDays()`, not in 10 March.
  - `getFoodByBarcode` returns the last logged numbers even if logged for an earlier day; `null` once its only Entry is deleted.
- [ ] **Step 3: Convert the streak and week tests to day strings**, keeping every case that still applies. Add: filling in a missed day joins both sides of the Streak.
- [ ] **Step 4: Write failing `findFood` tests**, mocking `db` and `openFoodFacts`: own Entry wins without a lookup; Open Food Facts gives `grams: 100` and the barcode; `null` → `'not-found'`; `'unavailable'` passes through; a storage failure falls back to the lookup.
- [ ] **Step 5: Run** `npm test`. Expected: the new tests FAIL.
- [ ] **Step 6: Implement storage and calculations.** Version 3 has one food table, `entries (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, barcode TEXT, carbs REAL NOT NULL, protein REAL NOT NULL, fat REAL NOT NULL, grams REAL, meal TEXT NOT NULL, day TEXT NOT NULL, created_at INTEGER NOT NULL)`. Below version 2, drop the old tables and create it. At version 2, in one transaction: create `entries_new`, copy `entries` joined to `foods` keeping ids (day is `strftime('%Y-%m-%d', created_at / 1000, 'unixepoch', 'localtime')`), drop both old tables, rename, set `user_version = 3`. "Last logged" is `created_at DESC, id DESC`.
- [ ] **Step 7: Build `EntryScreen`** in the spec's order: Name, Carbs, Protein, Fat, Grams (optional), live kcal, Meal, Save, Scan barcode, Cancel. The title is "Add food" or "Edit Entry". Editing hides Scan and adds Delete with the existing confirmation. Scan and its lookup spinner show in place of the form, so form state survives. A 100g scan shows "Filled from barcode: amounts for 100g"; failures show "Not found, type it in" or "No connection, type it in".
- [ ] **Step 8: Connect it.** `App.tsx` screens become `home`, `goal` and `entry`; Add passes today's day. `ScanScreen` becomes `{ onScanned, onCancel }` with no Recent. Today's rows show kcal, plus grams if known. Remove `parseFood`, `parseAddForm` and their types and tests.
- [ ] **Step 9: Run** `npm test && npx tsc --noEmit`. Expected: PASS. `grep -rn "per100g\|foodId" src App.tsx` prints nothing.
- [ ] **Step 10: Commit** `feat: log food on one screen with live Calories`.

---

### Task 3: Saved Food suggestions

**Files:** Create `src/foods.ts`, `src/FoodSuggestions.tsx`. Modify `src/db.ts`, `src/EntryScreen.tsx`. Test `src/foods.test.ts`, `src/db.test.ts`.

**Interfaces — Consumes:** `Food`, `fillForm`. **Produces:**
- `getFoods(): Promise<Food[]>` in `db.ts`: every Entry as a Food, last logged first
- `suggestFoods(foods: Food[], text: string): Food[]`
- `FoodSuggestions` props: `{ foods: Food[]; onPick: (food: Food) => void }`

- [ ] **Step 1: Write failing tests.**
  - `"oa"` finds "Oats" and "Rolled oats", not "Banana"; order is kept.
  - "Oats" logged twice appears once, with the newest numbers.
  - "Õun" and "õun " are one Food, found by `"õ"`.
  - Of 12 matches, `"a"` returns 5 and `" "` returns 10.
  - `getFoods` puts an Entry logged now for a past day before older ones.
- [ ] **Step 2: Run** `npm test -- foods db`. Expected: FAIL.
- [ ] **Step 3: Implement** `getFoods` and `suggestFoods`, comparing `name.trim().toLocaleLowerCase()`.
- [ ] **Step 4: Show them.** Adding only: matches sit under Name while it has text; an empty name shows "Recent" below the buttons. Rows are buttons with name and kcal. Picking calls `fillForm(food, true)`, keeps the Meal, dismisses the keyboard, and hides suggestions until Name changes. If loading fails, show none.
- [ ] **Step 5: Run** `npm test && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: suggest saved Foods while typing`.

---

### Task 4: Past days

**Files:** Create `src/useDay.ts`, `src/DayBar.tsx`. Modify `src/HomeScreen.tsx`, `src/Dashboards.tsx`, `App.tsx`, `package.json`, `package-lock.json`.

**Interfaces — Consumes:** `days.ts`, `getEntries`. **Produces:**
- `useDay(): { day: string; today: string; setDay: (day: string) => void }`
- `DayBar` props: `{ day: string; today: string; onChange: (day: string) => void }`
- `HomeScreen` and `Dashboards` gain `day`, `today`, `onDay: (day: string) => void`

- [ ] **Step 1: Install** with `npx expo install @react-native-community/datetimepicker`.
- [ ] **Step 2: Build `useDay`**, used in `App.tsx` so the day survives opening an Entry. When the app becomes active and the date has changed, both `today` and `day` move to the new date.
- [ ] **Step 3: Build `DayBar`** in place of the Today title: `<`, label, `>`. Targets are at least 44pt, labelled "Previous day", "Next day" and "Choose a day". `>` is disabled on today. The label opens a modal with the inline picker, `maximumDate` today, and Today and Done buttons.
- [ ] **Step 4: Use the day.** `HomeScreen` reloads when `day` changes and ignores results for a day no longer shown. Add saves to the day shown; saving, deleting and cancelling return to it. The Streak shows only on today. Copy becomes "No entries yet today" or "No entries this day", and "Could not load this day, try again".
- [ ] **Step 5: Run** `npm test && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: view and log past days`.

---

### Task 5: Log again

**Files:** Modify `src/db.ts`, `src/HomeScreen.tsx`. Test `src/db.test.ts`.

**Interfaces — Produces:** `copyMeal(from: string, meal: Meal, to: string): Promise<void>`

- [ ] **Step 1: Write the failing test.** Yesterday has two breakfast Entries and one lunch. After `copyMeal` of breakfast to today, today has both breakfasts in the same order with the same name, barcode, Macros and grams, and no lunch. Deleting a copy leaves yesterday unchanged.
- [ ] **Step 2: Run** `npm test -- db`. Expected: FAIL.
- [ ] **Step 3: Implement** with one `INSERT ... SELECT ... ORDER BY created_at, id`.
- [ ] **Step 4: Add "Log again"** beside each Meal heading on past days, with label "Log Breakfast again today". An `inFlight` ref makes a double tap copy once. Success calls `onDay(today)`; failure shows "Could not log again, try again".
- [ ] **Step 5: Run** `npm test && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: log a past Meal again`.

---

### Task 6: Folders

Added by the user. Moves only: no behaviour change.

**Files:** Move everything in `src/` except `theme.ts` and `useDay.ts`:

| Folder | Files |
|---|---|
| `src/screens/` | `Dashboards`, `EntryScreen`, `GoalScreen`, `HomeScreen`, `ScanScreen`, `WeekScreen` |
| `src/components/` | `Button`, `DayBar`, `Field`, `FoodSuggestions`, `MacroRing`, `MealPicker` |
| `src/logic/` | `barcode`, `days`, `entryForm`, `foods`, `macros`, `meals`, `streak`, `validate`, `week` |
| `src/data/` | `db`, `findFood`, `openFoodFacts`, `testDb` |

- [ ] **Step 1: Move** with `git mv`, each test beside its file, and fix imports and `jest.mock` paths. Where `logic` or `components` import a type from `db.ts`, move that type to the `logic` file it describes.
- [ ] **Step 2: Check the boundaries.** `grep -rnE "from '\.\./(screens|components|data)/" src/logic`, `grep -rnE "from '\.\./(screens|data)/" src/components` and `grep -rnE "from '\.\./(screens|components)/" src/data` print nothing.
- [ ] **Step 3: Run** `npm test && npx tsc --noEmit`. Expected: PASS with the same number of tests as before.
- [ ] **Step 4: Commit** `refactor: sort src into folders`.

---

## Final check

On the simulator, starting with Phase 1 data: the upgrade keeps it; 80 / 269 / 77 shows 2089 kcal; a suggestion fills and scales; an Entry added to yesterday stays there and restores the Streak; the calendar opens and returns; Log again copies once. Scanning needs the user's iPhone.

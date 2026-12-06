# Phase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Entries and Foods editable, group Today by Meal, and add a Daily goal and a Week dashboard.

**Architecture:** Screens stay behind the `useState` switch in `App.tsx`. All SQL stays in `src/db.ts`; calculations are pure functions with Jest tests.

**Tech Stack:** Expo 58, React Native 0.88, TypeScript, expo-sqlite, react-native-svg, Jest.

**Spec:** `issues/0009-phase-1-prd.md`, terms in `CONTEXT.md`. Each task also implements the named issue; its acceptance criteria apply.

## Global Constraints

- Branch `phase-1`. One commit per task. Do not push.
- No AI attribution anywhere: no `Co-Authored-By`, no tool names in commits or code.
- Runs in Expo Go. No new dependencies, no navigation library.
- Use CONTEXT.md terms in code and UI. Colours come from `useTheme()`, light and dark.
- No comments unless they give a non-obvious why, in one line. No nested ternaries. No one-line helpers that only wrap a literal.
- Tests compare named keys, use placeholder data, and go through public functions only.
- Every save uses the existing pattern in `src/LogFoodScreen.tsx`: `inFlight` ref, "Could not save, try again" on failure, typed values kept.
- Screens with text fields keep `automaticallyAdjustKeyboardInsets` and `keyboardShouldPersistTaps="handled"`.
- Done means `npm test` passes and `npx tsc --noEmit` prints nothing.

## Review Focus

1. Second launch after the wipe: data must still be there (Task 1).
2. Two typed Foods with no barcode: both save; empty must be stored as NULL, not `''` (Task 1).
3. Sunday: belongs to the week that began the Monday before (Task 6).
4. Goal of 0g for one macro: no NaN or infinite bar (Task 5).
5. Comma decimals ("62,5") in goal fields, as iPhone keyboards type them (Task 5).

## File Structure

| File | Responsibility | Task |
|---|---|---|
| `src/db.ts` | All storage | 1–6 |
| `src/testDb.ts` (new) | In-memory SQLite for tests | 1 |
| `src/meals.ts`, `src/MealPicker.tsx` (new) | Meal list, grouping; picker | 2 |
| `src/EditEntryScreen.tsx` (new) | Edit or delete an Entry, correct its Food | 3, 4 |
| `src/GoalScreen.tsx` (new) | Set the Daily goal | 5 |
| `src/week.ts`, `src/WeekScreen.tsx`, `src/Dashboards.tsx` (new) | Week calculation, page, sideways paging | 6 |

---

### Task 1: Log a Food without a barcode (0010)

**Files:** Create `src/testDb.ts`. Modify `src/db.ts`, `src/validate.ts`, `src/AddScreen.tsx`, `src/LogFoodScreen.tsx`, `src/ScanScreen.tsx`, `tsconfig.json`. Test `src/db.test.ts`, `src/validate.test.ts`.

**Interfaces — Produces:**
- `type Food = { id: number; barcode: string | null; name: string; per100g: Macros }`
- `saveEntry(barcode: string | null, name: string, per100g: Macros, grams: number): Promise<void>`
- `saveEntryForFood(foodId: number, grams: number): Promise<void>`
- `ParsedAdd.barcode: string | null`
- `openTestDb()` in `src/testDb.ts`

- [ ] **Step 1: Add the test database.** In `tsconfig.json` set `"types": ["jest", "node"]`. Create `src/testDb.ts`:

```ts
import { DatabaseSync } from 'node:sqlite';

type Param = string | number | null;

export function openTestDb() {
  const db = new DatabaseSync(':memory:');
  return {
    execAsync: async (sql: string) => db.exec(sql),
    runAsync: async (sql: string, ...params: Param[]) => {
      const { changes, lastInsertRowid } = db.prepare(sql).run(...params);
      return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
    },
    getAllAsync: async (sql: string, ...params: Param[]) => db.prepare(sql).all(...params),
    getFirstAsync: async (sql: string, ...params: Param[]) => db.prepare(sql).get(...params) ?? null,
    withTransactionAsync: async (task: () => Promise<void>) => {
      db.exec('BEGIN');
      try {
        await task();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
```

- [ ] **Step 2: Write failing tests.** Replace `src/db.test.ts` setup with the following. `launch()` again with the same `file` simulates reopening the app:

```ts
import { openTestDb } from './testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const macros = { carbs: 20, protein: 10, fat: 5 };
let file: ReturnType<typeof openTestDb>;
let open: jest.Mock;
let db: typeof import('./db');

function launch() {
  jest.resetModules();
  open = require('expo-sqlite').openDatabaseAsync;
  open.mockReset().mockResolvedValue(file);
  db = require('./db');
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 2, 10, 12) });
  file = openTestDb();
  launch();
});
afterEach(() => jest.useRealTimers());
```

Tests:
  - Keep `retries opening the database after a failure`: `open.mockRejectedValueOnce(new Error('disk busy'))`, first `db.getEntryTimestamps()` rejects, second resolves to `[]`.
  - `saves two Foods without a barcode`: `saveEntry(null, 'Banana', macros, 100)`, then Apple a second later (`jest.setSystemTime`); `getRecentFoods()` matches `[{ name: 'Apple', barcode: null }, { name: 'Banana', barcode: null }]`.
  - `logs a Food again by id`: save Banana, `saveEntryForFood(food.id, 50)`; `getTodayEntries()` has two Banana Entries, `getRecentFoods()` has one.
  - `finds a Food by barcode`: after `saveEntry('123', 'Oats', …)`, `getFood('123')` matches `{ barcode: '123', name: 'Oats' }`; `getFood('999')` is null.
  - `does not save an Entry when the barcode is taken`: a second `saveEntry('123', …)` rejects and today still has one Entry.
  - `replaces the old tables once`: `file.execAsync` the pre-Phase-1 `CREATE TABLE`s from current `db.ts` plus one row in each; `getTodayEntries()` is `[]`; save Banana; `launch()`; Banana is still there.
  - In `validate.test.ts`: drop the rejected-blank-barcode case; add that barcode `' '` parses to `barcode: null`.

- [ ] **Step 3:** Run `npm test`. Expected: new tests FAIL.

- [ ] **Step 4: Implement `src/db.ts`.** Inside the existing open chain: run `PRAGMA foreign_keys = ON`; read `PRAGMA user_version`; if below 1, in one transaction drop `entries` then `foods`, create the new tables and set `PRAGMA user_version = 1`. Comment: `// Wipes pre-Phase-1 test data; later schema changes must migrate instead.`

```sql
CREATE TABLE foods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  barcode TEXT UNIQUE,
  name TEXT NOT NULL,
  carbs REAL NOT NULL,
  protein REAL NOT NULL,
  fat REAL NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  food_id INTEGER NOT NULL REFERENCES foods(id),
  grams REAL NOT NULL,
  created_at INTEGER NOT NULL
);
```

`saveEntry` uses a plain `INSERT` (a taken barcode throws; the screen's retry then finds the saved Food) and the insert's `lastInsertRowId`.

- [ ] **Step 5: Implement validation and screens.** `parseAddForm`: blank barcode → `null`, no error. `AddScreen`: label "Barcode (optional)"; look up the existing Food only when there is a barcode. `LogFoodScreen`: pass `food.id`. `ScanScreen`: Recent keyed by `food.id`.

- [ ] **Step 6:** Run `npm test && npx tsc --noEmit`. Expected: PASS, no type errors.
- [ ] **Step 7:** Commit `feat: log a Food without a barcode`.

---

### Task 2: Meal on every Entry (0011)

**Files:** Create `src/meals.ts`, `src/meals.test.ts`, `src/MealPicker.tsx`. Modify `src/db.ts`, `src/db.test.ts`, `src/AddScreen.tsx`, `src/LogFoodScreen.tsx`, `src/HomeScreen.tsx`, `App.tsx`.

**Interfaces — Produces:**
- `MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'] as const`; `type Meal = (typeof MEALS)[number]`
- `MEAL_LABELS: Record<Meal, string>` (Breakfast, Lunch, Snacks, Dinner)
- `groupByMeal<T extends { meal: Meal; macros: Macros }>(entries: T[]): { meal: Meal; kcal: number; data: T[] }[]`; `kcal` is rounded after summing
- `MealPicker({ value, onChange }: { value: Meal | null; onChange: (meal: Meal) => void })`
- `saveEntry(barcode, name, per100g, grams, meal: Meal)`; `saveEntryForFood(foodId, grams, meal: Meal)`
- `TodayEntry` gains `meal: Meal`

- [ ] **Step 1: Write failing tests.**
  - `groupByMeal`: dinner, breakfast, dinner Entries → groups `breakfast`, `dinner`, with the dinner Entries in input order; `[]` → `[]`; two Entries of `{ carbs: 0.1, protein: 0, fat: 0 }` in one Meal → `kcal: 1` (0.8 rounded after summing).
  - db: `getTodayEntries()` returns the Meal passed to `saveEntry` and to `saveEntryForFood`. Update existing calls.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement `meals.ts` and storage.** Add `meal TEXT NOT NULL` to `entries`; raise the one-time wipe from version 1 to 2.
- [ ] **Step 4: Implement the picker and logging screens.** `MealPicker`: wrapping row of four pills, `accessibilityRole="radio"` with `accessibilityState={{ checked }}` inside a `radiogroup`; selected uses `accent`/`onAccent`, others `surface`/`text`. Both screens start with no Meal and show "Pick a Meal" when saving without one, after field errors. `onKnownFood` becomes `(food, grams, meal)`; `App.tsx` carries it to `LogFoodScreen` as `initialMeal`.
- [ ] **Step 5: Group Today.** In `HomeScreen`, replace `FlatList` with `SectionList` (`stickySectionHeadersEnabled={false}`) over `groupByMeal(entries)`; heading `Lunch · 620 kcal` in the existing `section` style. Remove the "Entries" heading.
- [ ] **Step 6:** Run `npm test && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 7:** Commit `feat: group Entries by Meal`.

---

### Task 3: Edit or delete an Entry (0012)

**Files:** Create `src/EditEntryScreen.tsx`. Modify `src/db.ts`, `src/db.test.ts`, `src/HomeScreen.tsx`, `src/Button.tsx`, `App.tsx`, `package.json`, `package-lock.json`.

**Interfaces:**
- Consumes: `MealPicker`, `Meal`, `parseGrams`, `deleteEntry(id)`
- Produces: `updateEntry(id: number, grams: number, meal: Meal): Promise<void>`; `EditEntryScreen({ entry, onDone, onCancel }: { entry: TodayEntry; onDone: () => void; onCancel: () => void })`; `HomeScreen` prop `onEdit: (entry: TodayEntry) => void`; `Button` variant `'destructive'`

- [ ] **Step 1: Write failing tests.**
  - `edits an Entry without moving its day`: save on 10 March, set the clock to 11 March, `updateEntry(1, 250, 'dinner')`; `getEntryTimestamps()` is unchanged; back on 10 March `getTodayEntries()` matches `[{ grams: 250, meal: 'dinner' }]`.
  - `deletes an Entry but keeps its Food`: after `deleteEntry(1)`, today is `[]` and `getFood('123')` still finds it.
- [ ] **Step 2:** Run `npm test`. Expected: the edit test FAILS.
- [ ] **Step 3: Implement** `updateEntry` and the screen: Food name as title, grams field, `MealPicker`, Save, Delete (destructive), Cancel. Save and Delete share one `inFlight` ref; failed delete shows "Could not delete, try again". Grams error: "Grams must be more than 0".
- [ ] **Step 4: Wire up.** `HomeScreen` rows become `Pressable` with `accessibilityRole="button"`; add `{ name: 'edit'; entry: TodayEntry }` to `Screen` in `App.tsx`.
- [ ] **Step 5: Remove swipe.** Delete `Swipeable` and its refs and styles, and `GestureHandlerRootView`. Confirm nothing imports them, then `npm uninstall react-native-gesture-handler react-native-reanimated react-native-worklets`.
- [ ] **Step 6:** Run `npm test && npx tsc --noEmit && npx expo export --platform ios --output-dir "$(mktemp -d)"`. Expected: PASS and the bundle builds.
- [ ] **Step 7:** Commit `feat: edit or delete an Entry by tapping it`.

---

### Task 4: Correct a Food (0013)

**Files:** Modify `src/db.ts`, `src/db.test.ts`, `src/validate.ts`, `src/validate.test.ts`, `src/EditEntryScreen.tsx`.

**Interfaces:**
- Consumes: Task 3's `updateEntry` and `EditEntryScreen`
- Produces: `TodayEntry` gains `foodId: number; per100g: Macros`; `updateEntry(id: number, grams: number, meal: Meal, food: { id: number; name: string; per100g: Macros }): Promise<void>`; `parseFood(form: Pick<AddForm, 'name' | 'carbs' | 'protein' | 'fat'>): { name: string; macros: Macros } | { error: string }`

- [ ] **Step 1: Write failing tests.**
  - `correcting a Food corrects past Entries`: log Oats 100g on 10 March and again on 11 March, correct it through the second Entry to `{ carbs: 60, protein: 10, fat: 7 }` and name "Rolled oats"; back on 10 March, today's Entry has that name and those macros.
  - `saves Entry and Food together or not at all`: `updateEntry` with a `null as never` name rejects, and grams are unchanged.
  - `parseFood`: returns the trimmed name and Macros; empty name → `'Name is required'`; over 100g total → the existing message.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Extract `parseFood` from `parseAddForm`, which then calls it; existing messages and tests stay. `updateEntry` runs both updates in one transaction, Entry first.
- [ ] **Step 4: Extend `EditEntryScreen`:** "Edit Entry" as title; grams and Meal first, then prefilled Name, Carbs, Protein and Fat per 100g with labels styled as in `AddScreen`, under the note "Changes here apply to every Entry of this Food". No barcode field.
- [ ] **Step 5:** Run `npm test && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 6:** Commit `feat: correct a Food from its Entry`.

---

### Task 5: Daily goal (0014)

**Files:** Create `src/GoalScreen.tsx`. Modify `src/db.ts`, `src/db.test.ts`, `src/validate.ts`, `src/validate.test.ts`, `src/macros.ts`, `src/macros.test.ts`, `src/MacroRing.tsx`, `src/HomeScreen.tsx`, `App.tsx`.

**Interfaces — Produces:**
- `getGoal(): Promise<Macros | null>`; `saveGoal(goal: Macros): Promise<void>`
- `parseGoal(form: { carbs: string; protein: string; fat: string }): Macros | { error: string }`
- `nonNegative(text: string): number | null`, now exported
- `goalShare(eaten: number, goal: number): number`, from 0 to 1
- `GoalScreen({ goal, onDone, onCancel }: { goal: Macros | null; onDone: () => void; onCancel: () => void })`
- `MacroRing({ total, goal, onPress }: { total: Macros; goal: Macros | null; onPress: () => void })`
- `HomeScreen` prop `onGoal: (goal: Macros | null) => void`

- [ ] **Step 1: Write failing tests.**
  - db: `getGoal()` is null at first; saving twice returns the second goal; it survives `launch()`.
  - `parseGoal`: `'200'`, `'62,5'`, `'0'` → `{ carbs: 200, protein: 62.5, fat: 0 }`; an empty or negative field → `'Goal must be numbers of 0 or more'`; all zero → `'Set at least one above 0'`.
  - `goalShare`: `(50, 200)` → 0.25; `(300, 200)` → 1; `(0, 0)` → 0; `(5, 0)` → 1.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement storage and calculations.** `CREATE TABLE IF NOT EXISTS goal (id INTEGER PRIMARY KEY CHECK (id = 1), carbs REAL NOT NULL, protein REAL NOT NULL, fat REAL NOT NULL)` on every open, outside the wipe; do not raise `user_version`.
- [ ] **Step 4: Build `GoalScreen`:** title "Daily goal", three labelled gram fields prefilled from `goal`, live `2100 kcal` total where an invalid field counts as 0, Save, Cancel. Add `{ name: 'goal'; goal: Macros | null }` to `Screen`.
- [ ] **Step 5: Show it on Today.** The ring is a `Pressable` button; the centre shows kcal eaten, then `/ 2100 kcal` with a goal or `kcal` without. Add the goal to its accessibility label and `accessibilityHint="Sets your Daily goal"`. With a goal each macro shows `40 / 200g`, its label and a thin bar in the macro's colour filled by `goalShare`, read as "Carbs, 40 of 200 grams". Without one, a "Set goal" link under the ring and no bars. Load the goal with the Entries; ring and link do nothing until it has loaded.
- [ ] **Step 6:** Run `npm test && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 7:** Commit `feat: set a Daily goal and show progress`.

---

### Task 6: Week dashboard (0015)

**Files:** Create `src/week.ts`, `src/week.test.ts`, `src/WeekScreen.tsx`, `src/Dashboards.tsx`. Modify `src/db.ts`, `src/db.test.ts`, `src/HomeScreen.tsx`, `App.tsx`.

**Interfaces:**
- Consumes: `getGoal`, `calories`, `totalMacros`
- Produces: `weekDays(now: number): Date[]`, seven local midnights from Monday; `weekSummary(entries: { createdAt: number; macros: Macros }[], now: number): { kcal: number[]; average: Macros | null }`, with seven rounded `kcal`, Monday first; `getEntriesSince(start: number): Promise<{ createdAt: number; macros: Macros }[]>`

- [ ] **Step 1: Write failing tests** (10 March 2026 is a Tuesday).
  - `weekDays`: Tuesday 10 March → first 9 March, last 15 March; Sunday 15 March 23:59 → first still 9 March; Monday 16 March 00:00 → first 16 March; 29 March (European clock change) and 8 March (US) → every item has `getHours() === 0` and the dates are consecutive.
  - `weekSummary`: Entries on Monday and Wednesday → kcal at indexes 0 and 2, the rest 0, `average` divided by 2 and not 7; two Entries on one day count as one Logged day; Entries outside the week are ignored; none → `average: null`; an Entry with zero Macros still counts as a Logged day.
  - db: `getEntriesSince` includes an Entry exactly at `start` and excludes one 1ms earlier.
- [ ] **Step 2:** Run `npm test && TZ=Europe/Berlin npx jest src/week.test.ts && TZ=America/New_York npx jest src/week.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `week.ts` and `getEntriesSince`. Step days with `setDate`, never by adding milliseconds.
- [ ] **Step 4: Build `WeekScreen`:** title "Week"; seven bars labelled M T W T F S S with kcal above each non-zero bar; heights relative to the larger of the highest day and the goal's Calories, guarding against 0; a goal line and its kcal only with a goal; then "Average per Logged day" with kcal and the three Macros. With `average` null, show only "No entries yet this week". Each bar reads like "Monday, 1840 calories". Load on mount and when the app becomes active, as `HomeScreen` does; on failure show "Could not load this week, try again".
- [ ] **Step 5: Build `Dashboards`:** a horizontal `pagingEnabled` `ScrollView` without an indicator, holding `HomeScreen` and `WeekScreen`, each `useWindowDimensions().width` wide, with the Add button fixed below. Move `SafeAreaView` and the Add footer out of `HomeScreen`. `App.tsx` renders `Dashboards` for `home`.
- [ ] **Step 6:** Run the Step 2 commands, `npx tsc --noEmit` and `npx expo export --platform ios --output-dir "$(mktemp -d)"`. Expected: all PASS.
- [ ] **Step 7:** Commit `feat: add a Week dashboard`.

---

## After the tasks

1. Whole-branch review.
2. Push `phase-1` and open a PR that says `cd64976` (Calories in the ring) is not on main.
3. Issue 0016: the product owner checks it on an iPhone.

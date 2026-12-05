# MVP implementation plan

Spec: CONTEXT.md (glossary, binding definitions), docs/adr/0001-expo-for-iphone-app.md, issues/*.md.

## Global Constraints

- Expo (React Native, TypeScript), runs in Expo Go on iPhone; no custom native modules.
- All data on-device (expo-sqlite). No backend, no accounts, no analytics.
- Food keyed by barcode, Macros (carbs, protein, fat) stored per 100g; fixed once saved.
- Entry = grams of a Food, always on the day created (phone local time); never edited or backdated, only deleted.
- No calories anywhere. ml treated as g.
- Use domain terms from CONTEXT.md in code and UI (Food, Entry, Macros, Macro split, Logged day, Streak).
- Pure logic (macro math, split, streak, Open Food Facts parsing) lives in plain TS modules with Jest unit tests.
- Minimal deps: only what Expo provides plus what a task needs. No comments restating code.

## Task 1: Log an Entry by typing it in (tracer)


Type: AFK

## What to build

The thinnest end-to-end path: an Expo app that opens in Expo Go on an iPhone, shows today's **Entries** with total carbs/protein/fat in grams, and has an "Add" action. Add opens a form for barcode, name, **Macros** per 100g and grams eaten. Saving creates the **Food** (if its barcode is new) and an **Entry** for today, stored on-device. See CONTEXT.md and docs/adr/0001.

## Acceptance criteria

- [ ] App runs in Expo Go on a real iPhone
- [ ] Saving the form creates a Food and a today Entry; today's list and macro totals update
- [ ] Entry macros = grams / 100 × the Food's Macros per 100g (unit tested)
- [ ] Data survives killing and reopening the app
- [ ] A barcode already in the catalog reuses the existing Food (Food is fixed once saved)

## Blocked by

None - can start immediately

## Task 2: Scan a barcode, look it up in the catalog


Type: HITL (camera needs a real iPhone to verify)

## What to build

Add opens the camera. Scanning a barcode already in the catalog goes straight to entering grams for that **Food**. An unknown barcode opens the form from 0001 with the barcode filled in.

## Acceptance criteria

- [ ] Camera permission requested with a clear message; denied → user can still use the typed form
- [ ] EAN-13 and UPC-A barcodes scan on a real iPhone
- [ ] Known barcode → grams screen → Entry saved
- [ ] Unknown barcode → form with barcode prefilled
- [ ] One scan triggers one navigation (no duplicate screens from repeated detections)

## Blocked by

- 0001

## Task 3: Open Food Facts lookup


Type: AFK

## What to build

When a scanned barcode isn't in the catalog, fetch it from Open Food Facts and prefill the review form with name and carbs/protein/fat per 100g. The user reviews or corrects before the **Food** is saved. Not found or offline opens the same form empty with a short message. Drinks given per 100ml are treated as per 100g.

## Acceptance criteria

- [ ] Hit → form prefilled with name and Macros per 100g, editable
- [ ] Missing macro from Open Food Facts → field left empty for the user to fill (not silently 0)
- [ ] Not found, network error or timeout → empty form with barcode and a message
- [ ] Requests use a generic app User-Agent (no personal details)
- [ ] Response parsing unit tested against sample payloads (hit, partial, not found)

## Blocked by

- 0002

## Task 4: Macro split ring


Type: AFK

## What to build

The home screen shows a ring with today's **Macro split**: each macro's share of today's total macro grams (by weight, not calories), next to the gram totals.

## Acceptance criteria

- [ ] Ring segments match carbs/protein/fat share of today's grams
- [ ] No Entries today → empty-state ring, no divide-by-zero
- [ ] Split calculation unit tested

## Blocked by

- 0001

## Task 5: Streak


Type: AFK

## What to build

The home screen shows the **Streak**: consecutive **Logged days** ending yesterday, plus today if today is already logged. An unlogged today does not break it; a whole unlogged day does. Days use the phone's local time.

## Acceptance criteria

- [ ] Logged the last 5 days, nothing yet today → 5
- [ ] Logged today and the last 5 days → 6
- [ ] Gap yesterday, logged today → 1
- [ ] Nothing ever logged → 0
- [ ] Entry at 23:59 and 00:01 count as different days (local time)
- [ ] All above as unit tests

## Blocked by

- 0001

## Task 6: Delete an Entry


Type: AFK

## What to build

Swipe an **Entry** in today's list to delete it. Totals, Macro split ring and Streak update. The **Food** stays in the catalog.

## Acceptance criteria

- [ ] Swipe → delete removes the Entry and persists
- [ ] Totals and ring update immediately
- [ ] Deleting today's last Entry makes today unlogged (Streak drops accordingly)
- [ ] The Food is not deleted

## Blocked by

- 0001

## Task 7: Recent Foods


Type: AFK

## What to build

The add screen shows a short list of recently logged **Foods**. Tapping one goes to entering grams, then saves an **Entry** for today — no scan needed.

## Acceptance criteria

- [ ] List shows distinct Foods, most recently logged first, capped (e.g. 10)
- [ ] Tap → grams → Entry saved for today
- [ ] Empty state when nothing logged yet

## Blocked by

- 0001

## Task 8: Minimalist visual pass


Type: HITL (design review)

## What to build

One pass over the home and add screens for a clean, minimal look: typography, spacing, colour for the three macros, light and dark mode. No new features.

## Acceptance criteria

- [ ] Consistent macro colours across ring, totals and Entries
- [ ] Works in light and dark mode
- [ ] Readable with iOS Dynamic Type at larger sizes
- [ ] Reviewed and approved by the product owner on a real iPhone

## Blocked by

- 0004
- 0005
- 0007


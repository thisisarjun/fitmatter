# Phase 2: simple logging

Status: on hold while requirements grow. Changed so far: grams are back as an optional field that scales the Macros of a saved or scanned Food, and the catalog with name suggestions joins this phase.

## Why

Logging food should take seconds. MyFitnessPal and similar apps are too much work, which is why Fitmatter exists. When a choice is unclear, the simpler one wins.

## Goals

- Type the Macros you ate (80g carbs, 269g protein, 77g fat) and see Calories (2089 kcal) update on every keystroke. 100g carbs alone shows 400 kcal.
- One screen for typing, scanning, Recent and editing.
- No "per 100g" storage, no weight, no barcode field.

## Not in this phase

Portion calculators, saved meals, calories from labels, corrections for fibre or alcohol.

Phase 3, likely: photo estimates. The user gives Claude a photo and ingredients, and it estimates carbs, protein, fat and portion, leaning slightly over or under as asked. The result fills in the same screen. Today the user does this in Claude and retypes it into MyFitnessPal.

It fails if adding food takes more steps than today, or if existing Entries are lost.

## Approaches

- **A. Each Entry keeps its own name and Macros (chosen by the user).** Editing changes only that Entry. Less code and fewer decisions, but a fix no longer reaches past Entries.
- **B. Foods also keep default Macros.** Recent is always the same, but every edit asks "this Entry or the Food?". Rejected as more complex.

## Decided by the user

- Macros are the amounts eaten.
- Scanning fills the same screen with whatever the barcode returns. The user may change it or leave it.
- Editing an Entry changes only that Entry.
- Calories come from Macros: 4 per gram of carbs or protein, 9 per gram of fat.

## The screen

    Name      [ Oats ]
    Carbs     [ 60 ] g
    Protein   [ 13 ] g
    Fat       [  7 ] g
              355 kcal

    [Breakfast] [Lunch] [Snacks] [Dinner]
    [Save]
    [Scan barcode]
    [Cancel]

    RECENT
    Banana
    Chicken rice

## Claude's calls

- **Add opens this screen**, not the camera. Scan is a button on it; cancelling a scan keeps what was typed.
- **Recent** shows the last 10 different names, ignoring case. Tapping one fills in the numbers last logged under that name.
- **Scanning** first uses your latest Entry with that barcode, then Open Food Facts. Numbers from Open Food Facts show "Filled from barcode: amounts for 100g". If nothing is found, or there is no connection, the form says so and stays usable.
- **The barcode is stored quietly** with the Entry so rescanning works. It is never shown.
- **Editing** hides Scan and Recent and adds Delete, with its confirmation.
- **Checks:** name and Meal are required. A blank Macro is 0, but at least one must be above 0. The 100g limit goes.
- **Today's list** shows each Entry's Calories instead of its weight.

## Existing data

Upgrade once, in one transaction, never wiping: each Entry gets its Food's name, barcode and Macros multiplied by grams / 100. Meal and time stay the same, so Today, Week and Streak do not change. The goal is untouched. Foods with no Entries are dropped.

## Left to the builder

File layout, names and tests. Tests must cover the upgrade, Recent, rescanning and the checks. `CONTEXT.md` must drop the per-100g wording.

# Phase 2: simple logging

## Why

Logging food should take seconds. MyFitnessPal and similar apps are too much work, which is why Fitmatter exists. When a choice is unclear, the simpler one wins.

## Goals

1. **One simple screen:** type the Macros you ate and see Calories on every keystroke.
2. **Saved Foods:** suggestions appear as you type a name.
3. **Past days:** see, add, fix and delete Entries on any past day.
4. **Log again:** copy a Meal from a past day to today.

It fails if adding food takes more steps than before, or if existing Entries are lost.

## Not in this phase

- **Photo estimates (likely Phase 3).** The user gives Claude a photo and ingredients; it estimates Macros and portion, leaning slightly over or under as asked, and fills in the same screen. Today the user does this in Claude and retypes it.
- Pasting from Claude, backup and restore, a catalog screen, portions, past weeks on Week.
- Calories from labels, or corrections for fibre or alcohol.

## Approaches

- **A. Each Entry keeps its own numbers (chosen).** A Food is only a template: the newest Entry with that name. Past days never change by surprise, and there is nothing to manage.
- **B. Foods keep their own numbers too.** More stable suggestions, but needs a screen to edit them and a choice on every edit. Rejected as more complex.

## 1. The screen

    Name      [ oa           ]
                Oats      355 kcal
                Oat milk   90 kcal
    Carbs     [    ] g
    Protein   [    ] g
    Fat       [    ] g
    Grams     [    ] optional
              0 kcal
    [Breakfast] [Lunch] [Snacks] [Dinner]
    [Save]  [Scan barcode]  [Cancel]

Decided by the user:

- Typing, scanning, suggestions and editing share this screen.
- Macros are the amounts eaten. 80g carbs, 269g protein and 77g fat is 2089 kcal; 100g carbs alone is 400 kcal. No barcode field.
- Scanning fills the screen with what the barcode returns, for the user to change or leave.
- Grams are optional. Changing them on a filled-in Food scales its Macros: Oats at 100g is 60 / 13 / 7, so 200g is 120 / 26 / 14.
- Editing an Entry changes only that Entry.

Claude's calls:

- Add opens this screen, not the camera. Cancelling a scan keeps what was typed.
- Grams scale only from a filled-in weight: a suggestion, scan or Entry that has grams. On a newly typed Food, grams just record the weight. Changing a Macro by hand makes the current Macros and grams the new starting point. Blank or zero grams leave Macros alone. Always scale from the starting point, so rounding never builds up.
- A scan uses the latest Entry with that barcode, else Open Food Facts with grams set to 100. If nothing is found or there is no connection, the screen says so and stays usable.
- The barcode is stored with the Entry, never shown. Renaming a picked suggestion drops it.
- Name and Meal are required. A blank Macro is 0, but at least one must be above 0. The 100g limit goes. Invalid text counts as 0 in the live total but cannot be saved.
- Editing hides Scan and suggestions, and adds Delete with its confirmation.
- Lists show each Entry's Calories, and its grams if known.

## 2. Saved Foods

Decided by the user: suggestions while adding and no catalog screen; one Food per name, with the newest numbers; deleting a Food's only Entry removes it.

Claude's calls: names match anywhere, ignoring case, newest first, at most 5. An empty name shows the 10 most recent. "Newest" means last logged, even if logged for a past day.

## 3. Past days

    <   Yesterday   >

Decided by the user: arrows move one day, and a calendar reaches any day. Adding to a missed day restores the Streak.

Claude's calls:

- Tapping the date opens the calendar, because a long press is hidden. It has a Today button. Future days are unavailable.
- Add, Edit and Delete work on the day shown and return to it. Reopening the app on a new day shows today.
- Each Entry keeps both the day it was eaten and the moment it was logged.
- The Streak shows only on Today.

## 4. Log again

Decided by the user: on a past day, each Meal has Log again. It copies every Entry in that Meal to the same Meal today, then shows today.

Claude's calls: copies are independent Entries with the same numbers. Today has no Log again button.

## Existing data

Upgrade once, in one transaction, never wiping. Each Entry gets its Food's name, barcode and Macros multiplied by grams / 100, and keeps its grams, Meal and time. Its day is the local day of that time. Today, Week and Streak do not change. The goal is untouched. Foods with no Entries are dropped.

## Left to the builder

File layout, names, calendar component and tests. Tests must cover the upgrade, scaling, suggestions, rescanning, checks, past-day Streak and Log again.

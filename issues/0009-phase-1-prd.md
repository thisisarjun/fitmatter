# 0009 — Phase 1 PRD

Type: PRD
Label: ready-for-agent

Terms are defined in CONTEXT.md. Stack: docs/adr/0001.

## Problem Statement

I can log what I eat, but I can't fix a mistake without deleting the Entry and logging it again, and a mistyped Food stays wrong forever. Foods without a barcode, like a banana, can't be logged at all. Today is one flat list with nothing to compare it against, and I can't see earlier days.

## Solution

Tap any Entry to edit or delete it. Pick a Meal for each Entry and see today grouped by Meal. Type in a Food without a barcode. Set a Daily goal and see progress against it. Swipe between a Today and a Week dashboard. Everything stays simple and easily editable.

## User Stories

### Editing

1. As a user, I want to tap an Entry to open it, so that I can fix a mistake.
2. As a user, I want to change an Entry's grams, so that its Macros are right.
3. As a user, I want to change an Entry's Meal, so that it sits under the right heading.
4. As a user, I want to correct a Food's name and Macros from one of its Entries, so that a typo doesn't stay forever.
5. As a user, I want a corrected Food to correct every past Entry of it, so that my Week is right too.
6. As a user, I want an edited Entry to stay on the day it was made, so that my Streak doesn't change.
7. As a user, I want a Delete button on the edit screen, so that I can remove an Entry.
8. As a user, I want to cancel an edit, so that nothing changes.
9. As a user, I want invalid values rejected with a clear message, so that I don't save nonsense.
10. As a user, I want my changes kept on screen if saving fails, so that I can try again.

### Logging

11. As a user, I want to pick breakfast, lunch, snacks or dinner each time I log, so that my day is organised.
12. As a user, I want to be told if I forgot to pick a Meal, so that an Entry never lands in the wrong one.
13. As a user, I want to leave the barcode empty when typing in a Food, so that I can log a banana.
14. As a user, I want a Food without a barcode to appear in Recent, so that I don't type it again.
15. As a user, I want a typed barcode I already saved to use the saved Food, so that I don't get duplicates.

### Today

16. As a user, I want Entries grouped under Meal headings with Calories ("Lunch · 620 kcal"), so that I see where my Calories came from.
17. As a user, I want the newest Entry first within a Meal, so that I find what I just logged.
18. As a user, I want Meals with no Entries hidden, so that the screen stays simple.
19. As a user, I want "No entries yet today" on an empty day, so that I know nothing is broken.
20. As a user, I want the ring to keep showing my Macro split, so that I still see my balance.
21. As a user, I want Calories eaten and my goal in the ring's centre, so that I know what's left.
22. As a user, I want eaten and goal grams with a thin bar for each of the Macros, so that I see which one I'm short on.

### Daily goal

23. As a user, I want to tap the ring to set my Daily goal, so that it's easy to change.
24. As a user, I want a "Set goal" link when I have no goal, so that I discover it.
25. As a user, I want to type carbs, protein and fat in grams and see total Calories live, so that I can hit the number I want.
26. As a user without a goal, I want plain Calories and no bars, so that the screen isn't cluttered.

### Week

27. As a user, I want to swipe sideways between Today and Week, so that moving is quick.
28. As a user, I want a bar of Calories for each day of this week, Monday to Sunday, so that I see my pattern.
29. As a user with a Daily goal, I want a goal line across the bars, so that I see which days went over.
30. As a user, I want my average Macros over Logged days only, so that days I forgot don't skew them.
31. As a user with nothing logged this week, I want an empty state, so that I don't see meaningless averages.
32. As a VoiceOver user, I want the ring, macro bars and Week bars to be read out, so that I get the same numbers.

## Implementation Decisions

- **Food identity:** Foods get their own id; barcode becomes optional but stays unique. Entries point to the Food id.
- **Schema:** Entries gain a required Meal. A single-row table holds the Daily goal.
- **No migration:** the phone holds only test data, so old tables are dropped and recreated once, guarded by the schema version so it can never repeat on a later launch.
- **Edit screen:** one screen for grams, Meal, Food name and Macros. Entry and Food are saved in one transaction. Barcode is not editable.
- **Delete:** swipe-to-delete is removed, along with any dependency only it used. Sideways swipe belongs to the dashboards alone.
- **Meal picker:** no default on logging; saving without one is an error. Shared by both logging screens and the edit screen.
- **Validation:** Food rules (name required, Macros 0 or more and within 100g per 100g) are shared by adding and editing. Goal grams are 0 or more, with at least one above 0.
- **Meal order:** breakfast, lunch, snacks, dinner.
- **Week:** the current local calendar week, Monday to Sunday, stepped by calendar so clock changes don't shift a day. Days still to come show no bar. Today counts toward the average once logged.
- **Goal comparison:** every day is compared to the current Daily goal. Bars stop at full when over; the numbers still show the real amount.
- **Navigation:** the existing screen switch stays; no navigation library. Dashboards use the platform's paged scrolling.

## Testing Decisions

Test behaviour through public functions, never internal SQL or component structure.

- **Calculation functions** (existing seam): Meal grouping, week totals and averages, goal validation and form parsing. Prior art: the macros, streak and validate tests.
- **Data module** (existing seam, raised): its public functions against a real in-memory SQLite in place of the phone's, so queries are really run. Covers optional barcode, editing a Food correcting past Entries, edits keeping the day, and the one-time recreate. Prior art: the data module test, which today mocks the database.
- **Screens:** checked by hand on an iPhone in Expo Go.

## Out of Scope

- Cancelling an Open Food Facts lookup
- Opening Settings after camera access is denied
- Refreshing at midnight while the app is open
- VoiceOver action to delete from the list
- Standalone or TestFlight build
- Quick add, backdating, and browsing or editing Entries from earlier days

## Further Notes

- Replaces two MVP rules: "Food is fixed once saved" (0001) and swipe-to-delete (0006).
- This branch includes the Calories-in-ring commit `cd64976`, which is not on main; the final PR must say so.

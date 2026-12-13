# 0029 — Save a Meal as a Saved meal and log it

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

On Today the user saves the **Entries** under one **Meal** as a named **Saved meal** (a template of Foods with grams, not a Meal and not an Entry). The Add screen lists Saved meals; picking one and a Meal and day adds all its Foods as independent Entries in one step. Delete a Saved meal without touching any Entry. Local only. PRD stories 31–37, 40, 41.

## Acceptance criteria

- [x] Save today's Entries of a Meal under a unique name; a duplicate name is rejected
- [x] Saved meals listed on the Add screen
- [x] Logging one creates independent Entries for the chosen Meal and day in a single transaction; a failure adds nothing
- [x] Later corrections to a Food do not change what the Saved meal logs
- [x] Deleting a Saved meal leaves every Entry alone
- [x] "Saved meal" added to CONTEXT.md (avoid: recipe, combo, preset)
- [x] db behavior covered by tests

## Blocked by

None - can start immediately

# 0029 — Save a Meal as a Saved meal and log it

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

On Today the user saves the **Entries** under one **Meal** as a named **Saved meal** (a template of Foods with grams, not a Meal and not an Entry). The Add screen lists Saved meals; picking one and a Meal and day adds all its Foods as independent Entries in one step. Delete a Saved meal without touching any Entry. Local only. PRD stories 31–37, 40, 41.

## Acceptance criteria

- [ ] Save today's Entries of a Meal under a unique name; a duplicate name is rejected
- [ ] Saved meals listed on the Add screen
- [ ] Logging one creates independent Entries for the chosen Meal and day in a single transaction; a failure adds nothing
- [ ] Later corrections to a Food do not change what the Saved meal logs
- [ ] Deleting a Saved meal leaves every Entry alone
- [ ] "Saved meal" added to CONTEXT.md (avoid: recipe, combo, preset)
- [ ] db behavior covered by tests

## Blocked by

None - can start immediately

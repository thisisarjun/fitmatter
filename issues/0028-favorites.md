# 0028 — Favorite Foods on the Add screen

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

On the Add screen the user can star a **Food**. Favorites sit above "Eaten before", follow the search text, and survive correcting the Food or deleting its **Entries**. Kept on the phone only and cleared on sign-out. PRD stories 1–8.

## Acceptance criteria

- [x] Star and unstar a Food from the Add screen; the star is at least 44pt and labeled for screen readers
- [x] Favorites listed above "Eaten before"; typing filters both lists
- [x] A favorite stays after the Food is corrected or all its Entries are deleted
- [x] No favorites: the Add screen looks as before
- [x] Sign-out clears favorites
- [x] db behavior covered by tests

## Blocked by

None - can start immediately

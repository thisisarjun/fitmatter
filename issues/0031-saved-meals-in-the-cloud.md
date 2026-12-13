# 0031 — Saved meals backed up to the account

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

Saved meals use the same change queue and cloud copy as **Entries**: new cloud tables and a D1 migration, upload and delete, returned by the cloud log, merged on sign-in without duplicates, synced before sign-out, wiped on sign-out. Cloud goes before any phone build that needs it. Older app builds keep working. PRD stories 42–45.

## Acceptance criteria

- [x] Saved meals upload and delete through the existing queue and show up in a second signed-in phone
- [x] Sign-in merges phone and account Saved meals by id, none duplicated
- [x] Sign-out syncs them first and then clears them
- [x] Worker tolerates builds that do not send them; old cloud logs still parse
- [x] Worker, sync and db tests pass
- [ ] Remote migration `0006_saved_meals.sql` applied (owner runs it, before any phone build that syncs Saved meals)

## Blocked by

- 0029

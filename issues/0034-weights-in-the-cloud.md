# 0034 — Weights backed up to the account

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

Weights ride the same change queue and cloud copy as Entries and Saved meals: cloud table and migration, upload and delete, merged on sign-in (the phone's weight for a day wins), synced before sign-out. Cloud before phone. Older builds keep working. PRD stories 19, 44, 45.

## Acceptance criteria

- [ ] A weight appears on a second signed-in phone
- [ ] Sign-in merge: one weight per day, phone value wins
- [ ] Sign-out syncs weights first
- [ ] Worker, sync and db tests pass; remote migration noted for the owner to run

## Blocked by

- 0031
- 0032

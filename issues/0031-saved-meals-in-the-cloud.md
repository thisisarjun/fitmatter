# 0031 — Saved meals backed up to the account

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

Saved meals use the same change queue and cloud copy as **Entries**: new cloud tables and a D1 migration, upload and delete, returned by the cloud log, merged on sign-in without duplicates, synced before sign-out, wiped on sign-out. Cloud goes before any phone build that needs it. Older app builds keep working. PRD stories 42–45.

## Acceptance criteria

- [ ] Saved meals upload and delete through the existing queue and show up in a second signed-in phone
- [ ] Sign-in merges phone and account Saved meals by id, none duplicated
- [ ] Sign-out syncs them first and then clears them
- [ ] Worker tolerates builds that do not send them; old cloud logs still parse
- [ ] Worker, sync and db tests pass; remote migration noted for the owner to run

## Blocked by

- 0029

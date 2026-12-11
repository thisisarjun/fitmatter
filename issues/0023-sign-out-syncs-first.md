# 0023 — Sign out syncs first

Type: AFK
Label: ready-for-agent

## What to build

Sign out syncs to the cloud, then wipes the phone. If changes are still waiting after the sync, offer Try again / Sign out anyway / Cancel.

## Acceptance criteria

- [x] Sync succeeds: sign out wipes the phone log
- [x] Sync fails: the three choices show, and each does what it says
- [x] Tests cover both paths

## Blocked by

None

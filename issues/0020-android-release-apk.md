# 0020 — Signed release APK on a family phone

Type: HITL
Label: ready-for-agent

## What to build

A signed release APK that friends and family sideload; no Play Store. The upload keystore lives outside git, with its passwords somewhere the owner keeps safe; losing it means users must uninstall to update. Version code bump and build steps are written down next to the iPhone steps.

## Acceptance criteria

- [x] Release APK builds signed with a keystore kept out of git
- [ ] Installs on a phone that has never had the app; sign-in and sync work
- [x] A second build with a higher version code installs over the first and keeps the log (emulator: v1 to v2 update; an Entry survived reinstalling v2)
- [x] Release steps recorded

## Blocked by

- 0019

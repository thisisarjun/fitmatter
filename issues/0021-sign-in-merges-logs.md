# 0021 — Sign-in always merges phone and account logs

Type: AFK
Label: ready-for-agent

## What to build

Signing in merges the phone log with the account log; no choice is asked. Remove the "Which food log?" pop-up and the "Restore from my account" button. Phone goal wins if set, else the account's.

## Acceptance criteria

- [ ] Signing in with entries on both sides leaves all entries on both, none duplicated
- [ ] Phone goal kept if set, else the account's goal is used
- [ ] No "Which food log?" prompt, no "Restore from my account" button
- [ ] Merge logic covered by tests

## Blocked by

None

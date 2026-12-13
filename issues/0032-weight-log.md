# 0032 — Log weight and see the latest on Week

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

A Weight card on Week shows the latest weight. The user logs a weight in kg (one decimal) for today or an earlier day, with the existing day picker, replacing that day's value, or deletes it. Invalid values are rejected. Local only; signed-out warning wording covers it. PRD stories 9–14, 20.

## Acceptance criteria

- [x] One weight per local day; saving again replaces it
- [x] Range about 20–400 kg; zero, negative and absurd values rejected with a message
- [x] Delete a weight
- [x] Card shows the latest weight, or a prompt when none
- [x] Covered by db tests

## Blocked by

None - can start immediately

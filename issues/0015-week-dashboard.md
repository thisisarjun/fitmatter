# 0015 — Week dashboard

Type: AFK
Label: ready-for-agent
Parent: 0009

## What to build

Swiping sideways moves between Today and Week. Week shows **Calories** for each day of the current week, Monday to Sunday, and average **Macros** over **Logged days**.

## Acceptance criteria

- [ ] Swipe moves between Today and Week; the app opens on Today
- [ ] Seven bars, Monday to Sunday, local time; days still to come have no bar
- [ ] Goal line when a Daily goal is set, none otherwise
- [ ] Averages count Logged days only, including today once logged
- [ ] "No entries yet this week" when nothing is logged
- [ ] Correct across clock changes and on Sundays (unit tested)

## Blocked by

- 0012
- 0014

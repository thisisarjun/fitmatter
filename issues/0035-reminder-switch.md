# 0035 — Daily reminder switch on Profile

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

Profile gets a reminder switch, off by default, with a time picker. Switching on asks for notification permission and schedules a daily local notification ("Log what you ate today"); denial leaves it off with an explanation; switching off cancels everything. Android notification channel created once. Adds a native dependency, so it needs a new native build. Free, no server. PRD stories 21–24, 27–29.

## Acceptance criteria

- [ ] Off by default; permission asked only when switching on
- [ ] Denied: switch stays off with how to allow it
- [ ] On: one reminder at the chosen time every day; changing the time moves it
- [ ] Off: no reminder is pending
- [ ] Notification adapter (schedule, cancel, permission) is mocked in tests

## Blocked by

None - can start immediately

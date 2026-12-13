# 0036 — Reminder stays quiet on days already logged

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

The app picks the next reminder time: if today is already a **Logged day** the next one is tomorrow's, and it reschedules on open, on foreground and after each save. Reminders keep coming on later days and survive a phone restart. PRD stories 25, 26, 30.

## Acceptance criteria

- [ ] No reminder on a day with an Entry; reminder still on the next day
- [ ] Rescheduled on open, foreground and save
- [ ] Survives a restart
- [ ] Time already passed today, midnight and clock changes handled; next-reminder-time is a pure module with unit tests

## Blocked by

- 0035

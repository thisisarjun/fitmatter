# 0005 — Streak

Type: AFK

## What to build

The home screen shows the **Streak**: consecutive **Logged days** ending yesterday, plus today if today is already logged. An unlogged today does not break it; a whole unlogged day does. Days use the phone's local time.

## Acceptance criteria

- [ ] Logged the last 5 days, nothing yet today → 5
- [ ] Logged today and the last 5 days → 6
- [ ] Gap yesterday, logged today → 1
- [ ] Nothing ever logged → 0
- [ ] Entry at 23:59 and 00:01 count as different days (local time)
- [ ] All above as unit tests

## Blocked by

- 0001

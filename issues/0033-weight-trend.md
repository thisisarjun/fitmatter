# 0033 — Weight trend on Week

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

The Weight card shows the change over the last 7 days and a line over the last 30 days, skipping days with no weight. With fewer than 2 weights it says "Log a weight to see your trend". PRD stories 15–18.

## Acceptance criteria

- [x] 7-day change correct, including across clock changes
- [x] 30-day line skips empty days, no zeros
- [x] Fewer than 2 weights shows the prompt, not an empty chart
- [x] Trend logic is a pure module with unit tests

## Blocked by

- 0032

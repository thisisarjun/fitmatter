# 0039 — Green check on built-in foods, which cannot be deleted

Type: AFK
Label: ready-for-agent
Parent: 0027

## What to build

Foods from the built-in common foods list (0038) show a green check, so the user can tell them from their own. Built-in foods cannot be deleted or edited as Foods; logging one still creates a normal, freely editable **Entry**. The user's own foods have no check and behave as before. The check is not colour alone: it has a text label for screen readers.

## Acceptance criteria

- [ ] Built-in foods show a green check in Add search; the user's own foods do not
- [ ] No delete or edit-the-Food action on a built-in food
- [ ] An Entry made from a built-in food can be edited and deleted like any Entry
- [ ] If the user saves their own food with the same name as a built-in one, theirs wins and has no check
- [ ] The check has an accessibility label and works in every theme

## Blocked by

- 0038

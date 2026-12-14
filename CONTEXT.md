# Fitmatter

A personal food log for iPhone and Android: scan a barcode or type a food in, log what you ate, see your macro split and logging streak. Everything lives on the user's phone.

## Language

**Food**:
Something the user eats, kept in their personal catalog as a template: it fills in a new **Entry**, which can then be changed freely. Comes from a barcode scan, an **Estimate** or what the user types. There is one Food per name, holding the numbers last logged under it.
_Avoid_: Item, product, ingredient, template

**Common food**:
A generic **Food** (banana, rice, egg) from the list bundled in the app, per 100 g with **Macros** and **Calories**. Read-only and not part of the user's catalog until an **Entry** is logged from it; a Food the user saved under the same name wins over it.

**Estimate**:
Claude's best guess at the name, **Macros** and weight of what the user is eating, from up to 4 photos, a note or both. Several photos give one combined Estimate. It fills in a new **Entry** and is not kept itself; once saved, that Entry is like any other.
_Avoid_: Analysis, AI entry, scan (that is for barcodes)

**Macros**:
Carbs, protein and fat, in grams. On an **Entry** they are the amounts eaten; any of them can be blank when unknown, which adds nothing to a total.
_Avoid_: Nutrients, nutrition (when meaning just these three)

**Macro split**:
Each macro's share of the day's total **Macros** by weight (grams), not by calories.
_Avoid_: Ratio, breakdown

**Calories**:
Energy in kcal. On an **Entry**, worked out from **Macros** when all three are set and not all 0: 4 per gram of carbs or protein, 9 per gram of fat; typing Calories then scales all three Macros by the same share. Otherwise what the user typed, or if they typed none, worked out from the Macros there are.
_Avoid_: Energy

**Daily goal**:
The **Calories** and grams of each of the **Macros** the user aims to eat in a day. Calories alone fill in the Macros, split 40/30/30 carbs/protein/fat by Calories. Changing a Macro makes the Calories follow; changing the Calories scales all three Macros by the same share. There is one goal at a time; every day, past or present, is compared against the current one.
_Avoid_: Target, budget, limit

**Entry**:
One independent record of something the user ate, with its own name, **Macros** and, if typed, **Calories**, and its weight in grams if known. Can be edited or deleted without affecting any other Entry, and changing a **Food** never changes it. Belongs to the day it was eaten, which can be today or any past day.
_Avoid_: Log, meal, serving

**Saved meal**:
A named list of **Food** snapshots (name, barcode, **Calories**, **Macros**, grams) kept as a template that fills new **Entries** once, for a chosen **Meal** and day. Later corrections to a Food do not change it; logged Entries and the Saved meal are independent. Names are unique. Not a **Meal**, not an **Entry**.
_Avoid_: Recipe, combo, preset

**Meal**:
Which of breakfast, lunch, snacks or dinner an **Entry** was eaten as, chosen by the user by adding to that Meal. Belongs to the Entry, not the **Food**.
_Avoid_: Category, meal type

**Logged day**:
A calendar day, in the phone's local time, with at least one **Entry**, even one added later.

**Weight**:
The user's body weight in kg with one decimal. One per calendar day, in the phone's local time; saving again for a day replaces it.
_Avoid_: Measurement, check-in

**Streak**:
The number of consecutive **Logged days** ending yesterday, plus today if today is already a **Logged day**. An unlogged today does not break it; a whole unlogged day does.
_Avoid_: Chain, run

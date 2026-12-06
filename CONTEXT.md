# Fitmatter

A personal food log for iPhone: scan a barcode or type a food in, log what you ate, see your macro split and logging streak. Everything lives on the user's phone.

## Language

**Food**:
Something the user eats, kept in their personal catalog with its **Macros** per 100g. A packaged Food is recognised by its barcode; others, like a banana, have none. Created when the user first scans it or types it in. Its name and Macros can be corrected later, which also corrects every past **Entry** of it.
_Avoid_: Item, product, ingredient

**Macros**:
Carbs, protein and fat, in grams. A **Food** states them per 100g; when a barcode isn't found the user enters them by hand.
_Avoid_: Nutrients, nutrition (when meaning just these three)

**Macro split**:
Each macro's share of the day's total **Macros** by weight (grams), not by calories.
_Avoid_: Ratio, breakdown

**Calories**:
Energy in kcal, worked out from **Macros**: 4 per gram of carbs or protein, 9 per gram of fat.
_Avoid_: Energy

**Daily goal**:
The grams of each of the **Macros** the user aims to eat in a day. Its **Calories** follow from those grams and are never set separately. There is one goal at a time; every day, past or present, is compared against the current one.
_Avoid_: Target, budget, limit

**Entry**:
One record of the user eating an amount of a **Food**, measured in grams. Can be edited or deleted, but always belongs to the day it was made; never backdated.
_Avoid_: Log, meal, serving

**Meal**:
Which of breakfast, lunch, snacks or dinner an **Entry** was eaten as, chosen by the user for each Entry. Belongs to the Entry, not the **Food**.
_Avoid_: Category, meal type

**Logged day**:
A calendar day, in the phone's local time, with at least one **Entry**.

**Streak**:
The number of consecutive **Logged days** ending yesterday, plus today if today is already a **Logged day**. An unlogged today does not break it; a whole unlogged day does.
_Avoid_: Chain, run

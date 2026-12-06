# Fitmatter

A personal food log for iPhone: scan a product's barcode, log what you ate, see your macro split and logging streak. Everything lives on the user's phone.

## Language

**Food**:
A product in the user's personal catalog, identified by its barcode, with its **Macros** per 100g. Created the first time a barcode is scanned, after the user reviews or types its Macros; fixed once saved.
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

**Entry**:
One record of the user eating an amount of a **Food**, measured in grams. Always belongs to the day it was made; never backdated or edited, only deleted.
_Avoid_: Log, meal, serving

**Logged day**:
A calendar day, in the phone's local time, with at least one **Entry**.

**Streak**:
The number of consecutive **Logged days** ending yesterday, plus today if today is already a **Logged day**. An unlogged today does not break it; a whole unlogged day does.
_Avoid_: Chain, run

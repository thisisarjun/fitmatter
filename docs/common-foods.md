# Common foods data

`src/data/commonFoods.json` holds the Common foods shown in Add search. Values are per 100 g.

- Source: USDA FoodData Central, SR Legacy (April 2018) and Foundation Foods (December 2025 release).
- License: public domain, CC0 1.0. No attribution required; credit given here anyway.
- Downloaded: 14 December 2026 from https://fdc.nal.usda.gov/download-datasets
- Size: 434 foods, picked by hand from `scripts/common-foods.txt` (display name, then the USDA description it maps to).
- Fields: carbs, protein and fat in grams (nutrients 205, 203, 204); calories from the USDA energy value in kcal (208, or 957/958 in Foundation Foods), not recomputed, so alcohol and cocoa differ from 4/4/9.

Rebuild:

```
node scripts/build-common-foods.mjs <FoodData_Central_sr_legacy_food_json_2018-04.json> <FoodData_Central_foundation_food_json_2025-12-18.json>
```

The script fails on a missing, ambiguous or duplicate name rather than guessing.

Indian dishes (dal, roti, paneer) are not included: USDA has no prepared Indian dishes, and the Indian food tables found (IFCT) are not clearly free to redistribute. Ingredients USDA does carry (besan, ghee, lentils, chickpeas, mung and pigeon peas, bitter gourd, drumstick) are in.

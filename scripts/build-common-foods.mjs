// Usage: node scripts/build-common-foods.mjs <sr-legacy.json> <foundation.json>
// Writes src/data/commonFoods.json from the names in scripts/common-foods.txt.
import { readFileSync, writeFileSync } from 'node:fs';

const [srPath, foundationPath] = process.argv.slice(2);
const foods = [
  ...JSON.parse(readFileSync(srPath, 'utf8')).SRLegacyFoods,
  ...JSON.parse(readFileSync(foundationPath, 'utf8')).FoundationFoods,
].map((food) => ({ ...food, label: food.description.replace(/ \(Includes[^)]*\)?$/, '').toLowerCase() }));

const amount = (food, ...numbers) => {
  for (const number of numbers) {
    const found = food.foodNutrients.find((n) => n.nutrient.number === number && n.amount !== undefined);
    if (found) return found.amount;
  }
  return null;
};
const round = (value) => Math.round(value * 10) / 10;

const spec = readFileSync(new URL('./common-foods.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);
const failures = [];
const seen = new Set();
const out = [];
for (const line of spec) {
  const [name, source] = line.split(' | ').map((s) => s.trim());
  const wanted = source.toLowerCase();
  const exact = foods.filter((f) => f.label === wanted);
  const starts = exact.length ? exact : foods.filter((f) => f.label.startsWith(wanted));
  if (starts.length === 0) {
    failures.push(`MISSING ${name} | ${source}`);
    continue;
  }
  if (new Set(starts.map((f) => f.label)).size > 1) {
    failures.push(`AMBIGUOUS ${name} | ${source}\n   ${starts.slice(0, 6).map((f) => f.description).join('\n   ')}`);
    continue;
  }
  const food = starts[0];
  const carbs = amount(food, '205');
  const protein = amount(food, '203');
  const fat = amount(food, '204', '298');
  const kcal = amount(food, '208', '957', '958');
  if ([carbs, protein, fat, kcal].includes(null)) {
    failures.push(`NO MACROS ${name} | ${food.description}`);
    continue;
  }
  if (seen.has(name)) {
    failures.push(`DUPLICATE ${name}`);
    continue;
  }
  seen.add(name);
  out.push({ name, carbs: round(carbs), protein: round(protein), fat: round(fat), calories: Math.round(kcal) });
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
writeFileSync(new URL('../src/data/commonFoods.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`${out.length} foods`);

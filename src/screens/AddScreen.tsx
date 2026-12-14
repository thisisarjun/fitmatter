import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../components/Button';
import { FoodRow } from '../components/FoodRow';
import { SavedMeal, deleteSavedMeal, getFavorites, getFoods, getSavedMeals, logSavedMeal, setFavorite } from '../data/db';
import { sync } from '../data/sync';
import { findFood } from '../data/findFood';
import { normalizeBarcode } from '../logic/barcode';
import { emptyForm, EntryForm, Filling, fillForm, isComplete, setBarcode } from '../logic/entryForm';
import { suggestCommonFoods } from '../logic/commonFoods';
import { Food, key, suggestFoods } from '../logic/foods';
import { totalCalories, totalMacros } from '../logic/macros';
import { Meal, MEAL_LABELS } from '../logic/meals';
import { useTheme } from '../theme';
import { EstimateScreen } from './EstimateScreen';
import { FoodScreen } from './FoodScreen';
import { SavedMealEdit } from './SavedMealEdit';
import { ScanScreen } from './ScanScreen';

type Mode =
  | { name: 'list' | 'scan' | 'lookup' }
  | { name: 'estimate'; startNow: boolean }
  | { name: 'food'; form: EntryForm; editing: boolean; notice: string | null };

type Props = { day: string; meal: Meal; onDone: () => void };

export function AddScreen({ day, meal, onDone }: Props) {
  const theme = useTheme();
  const [mode, setMode] = useState<Mode>({ name: 'list' });
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<{ uri: string; base64: string }[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [favorites, setFavorites] = useState<Food[]>([]);
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [editingSavedId, setEditingSavedId] = useState<number | null>(null);

  useEffect(() => {
    getFoods().then(setFoods, () => {});
    getFavorites().then(setFavorites, () => {});
    getSavedMeals().then(setSavedMeals, () => {});
  }, []);

  async function toggleStar(food: Food) {
    await setFavorite(food, !favorites.some((f) => key(f) === key(food))).catch(() => {});
    setFavorites(await getFavorites().catch(() => favorites));
  }

  async function logSaved(saved: SavedMeal) {
    try {
      await logSavedMeal(saved.id, meal, day);
      sync();
      onDone();
    } catch {
      setSavedError('Could not log this Saved meal, try again');
    }
  }

  function confirmDeleteSaved(saved: SavedMeal) {
    Alert.alert('Delete this Saved meal?', 'Entries already logged stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteSavedMeal(saved.id);
            setSavedMeals(await getSavedMeals());
          } catch {
            setSavedError('Could not delete, try again');
          }
        },
      },
    ]);
  }

  const typed = text.trim() !== '';
  const suggestions = suggestFoods(foods, text);
  const commonSuggestions = suggestCommonFoods(text, foods);
  const starredFoods = favorites.filter((food) => key(food).includes(text.trim().toLocaleLowerCase()));
  const isStarred = (food: Food) => favorites.some((f) => key(f) === key(food));

  async function onScanned(raw: string) {
    setMode({ name: 'lookup' });
    const barcode = normalizeBarcode(raw);
    const found = await findFood(barcode);
    if (found === 'not-found' || found === 'unavailable') {
      const notice = found === 'not-found' ? 'Not found, type it in' : 'No connection, type it in';
      setMode({ name: 'food', form: setBarcode({ ...emptyForm, name: text }, barcode), editing: true, notice });
      return;
    }
    const filling = { ...found, name: found.name ?? text };
    const notice = found.source === 'lookup' ? 'Filled from barcode: amounts for 100g' : null;
    setMode({ name: 'food', form: fillForm(filling), editing: found.source === 'lookup' && !isComplete(filling), notice });
  }

  function onEstimated({ filling, assumptions }: { filling: Filling & { name: string }; assumptions: string }) {
    setMode({ name: 'food', form: fillForm(filling), editing: false, notice: assumptions ? `Assumed: ${assumptions}` : null });
  }

  const backToList = () => setMode({ name: 'list' });

  if (mode.name === 'scan') return <ScanScreen onScanned={onScanned} onCancel={backToList} />;
  if (mode.name === 'estimate') {
    return (
      <EstimateScreen
        photos={photos}
        note={text}
        startNow={mode.startNow}
        onPhotos={setPhotos}
        onNote={setText}
        onEstimated={onEstimated}
        onCancel={backToList}
      />
    );
  }
  if (mode.name === 'food') {
    return (
      <FoodScreen
        day={day}
        meal={meal}
        start={mode.form}
        startEditing={mode.editing}
        notice={mode.notice}
        onDone={onDone}
        onBack={backToList}
      />
    );
  }
  if (mode.name === 'lookup') {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={styles.top}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
            Add to {MEAL_LABELS[meal]}
          </Text>
          <Pressable accessibilityRole="button" style={styles.cancel} onPress={onDone}>
            <Text style={[styles.cancelText, { color: theme.text }]}>Cancel</Text>
          </Pressable>
        </View>
        <TextInput
          style={[styles.input, { backgroundColor: theme.surface, color: theme.text }]}
          accessibilityLabel="Search or describe food"
          placeholder="Search or describe food"
          placeholderTextColor={theme.textMuted}
          value={text}
          onChangeText={setText}
        />
        <View style={styles.buttons}>
          <View style={styles.grow}>
            <Button title="Estimate" variant="secondary" onPress={() => setMode({ name: 'estimate', startNow: false })} />
          </View>
          <View style={styles.grow}>
            <Button title="Scan barcode" variant="secondary" onPress={() => setMode({ name: 'scan' })} />
          </View>
          <View style={styles.grow}>
            <Button
              title="Enter manually"
              variant="secondary"
              onPress={() => setMode({ name: 'food', form: { ...emptyForm, name: text }, editing: true, notice: null })}
            />
          </View>
        </View>
        {typed && (
          <Button
            title="Estimate this food"
            onPress={() => {
              setPhotos([]);
              setMode({ name: 'estimate', startNow: true });
            }}
          />
        )}
      </View>
      <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        {savedMeals.length > 0 && (
          <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>
            Saved meals
          </Text>
        )}
        {savedError && <Text style={[styles.empty, { color: theme.danger }]}>{savedError}</Text>}
        {savedMeals.map((saved) =>
          editingSavedId === saved.id ? (
            <SavedMealEdit
              key={saved.id}
              saved={saved}
              onChanged={() => getSavedMeals().then(setSavedMeals, () => {})}
              onDone={() => setEditingSavedId(null)}
            />
          ) : (
            <View key={saved.id}>
              <FoodRow
                food={{ name: saved.name, macros: totalMacros(saved.foods.map((f) => f.macros)), calories: totalCalories(saved.foods) }}
                onPress={() => logSaved(saved)}
                onDelete={() => confirmDeleteSaved(saved)}
              />
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${saved.name}`} onPress={() => setEditingSavedId(saved.id)} style={styles.edit}>
                <Text style={[styles.editText, { color: theme.textMuted }]}>Edit</Text>
              </Pressable>
            </View>
          ),
        )}
        {starredFoods.length > 0 && (
          <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>
            Favorites
          </Text>
        )}
        {starredFoods.map((food) => (
          <FoodRow
            key={food.name}
            food={food}
            starred
            onToggleStar={() => toggleStar(food)}
            onPress={() => setMode({ name: 'food', form: fillForm(food, true), editing: false, notice: null })}
          />
        ))}
        {foods.length > 0 && (
          <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>
            Eaten before
          </Text>
        )}
        {foods.length > 0 && suggestions.length === 0 && (
          <Text style={[styles.empty, { color: theme.textMuted }]}>No saved Food matches</Text>
        )}
        {suggestions.map((food) => (
          <FoodRow
            key={food.name}
            food={food}
            starred={isStarred(food)}
            onToggleStar={() => toggleStar(food)}
            onPress={() => setMode({ name: 'food', form: fillForm(food, true), editing: false, notice: null })}
          />
        ))}
        {commonSuggestions.length > 0 && (
          <Text accessibilityRole="header" style={[styles.heading, { color: theme.textMuted }]}>
            Common foods, per 100 g
          </Text>
        )}
        {commonSuggestions.map((food) => (
          <FoodRow
            key={food.name}
            food={food}
            verified
            onPress={() => setMode({ name: 'food', form: fillForm(food, true), editing: false, notice: null })}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  top: { paddingHorizontal: 24, paddingTop: 16, gap: 16 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontSize: 28, fontWeight: '700' },
  cancel: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
  cancelText: { fontSize: 17, fontWeight: '600' },
  input: { borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grow: { flexGrow: 1 },
  list: { paddingHorizontal: 24, paddingTop: 24, paddingBottom: 16 },
  heading: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
  edit: { minHeight: 44, justifyContent: 'center', alignItems: 'flex-end' },
  editText: { fontSize: 15, fontWeight: '600' },
  empty: { fontSize: 17, paddingVertical: 12 },
});

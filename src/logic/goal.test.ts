import { GoalField, changeGoal, goalForm, parseGoal, readGoal } from './goal';

const blank = { carbs: null, protein: null, fat: null };

function typed(...changes: [GoalField, string][]) {
  return changes.reduce((form, [field, value]) => changeGoal(form, field, value), goalForm(null));
}

const amounts = ({ calories, carbs, protein, fat }: ReturnType<typeof typed>) => ({ calories, carbs, protein, fat });

describe('changeGoal', () => {
  test('Calories alone fill the Macros 40/30/30', () => {
    expect(amounts(typed(['calories', '2000']))).toEqual({ calories: '2000', carbs: '200', protein: '150', fat: '67' });
  });

  test('changing a Macro makes Calories follow, the others stay', () => {
    expect(amounts(typed(['calories', '2000'], ['protein', '180']))).toEqual({ calories: '2123', carbs: '200', protein: '180', fat: '67' });
  });

  test('changing Calories scales all three by the same share, typed digit by digit', () => {
    const custom = typed(['calories', '2000'], ['protein', '180']);
    const lower = ['1', '18', '180', '1800'].reduce((form, value) => changeGoal(form, 'calories', value), custom);
    expect(amounts(lower)).toEqual({ calories: '1800', carbs: '170', protein: '153', fat: '57' });
  });

  test('reopens a saved goal and scales from it', () => {
    const form = goalForm({ calories: 2000, carbs: 200, protein: 150, fat: 67 });
    expect(amounts(changeGoal(form, 'calories', '1000'))).toEqual({ calories: '1000', carbs: '100', protein: '75', fat: '33' });
  });

  test('splits 40/30/30 again once the Macros come to 0 Calories', () => {
    const zero = typed(['carbs', '0'], ['protein', '0'], ['fat', '0']);
    expect(amounts(changeGoal(zero, 'calories', '1000'))).toEqual({ calories: '1000', carbs: '100', protein: '75', fat: '33' });
  });

  test('leaves the Macros alone while Calories are not a number', () => {
    expect(amounts(changeGoal(typed(['calories', '2000']), 'calories', ''))).toEqual({ calories: '', carbs: '200', protein: '150', fat: '67' });
  });
});

describe('parseGoal', () => {
  test('saves Calories and Macros as shown', () => {
    expect(parseGoal(typed(['calories', '2000'], ['protein', '180']))).toEqual({ calories: 2123, carbs: 200, protein: 180, fat: 67 });
  });

  test('fills Macros 40/30/30 for a Calories-only goal saved without Macros', () => {
    expect(parseGoal(goalForm({ calories: 1500, ...blank }))).toEqual({ calories: 1500, carbs: 150, protein: 113, fat: 50 });
  });

  test.each([
    ['no Calories', {}, 'Set your Calories'],
    ['text Calories', { calories: 'abc' }, 'Goal must be numbers of 0 or more'],
    ['a blank Macro', { calories: '2000', carbs: '200', protein: '150' }, 'Macros must be numbers of 0 or more'],
    ['0 Calories with Macros', { calories: '0', carbs: '0', protein: '0', fat: '0' }, 'Set at least one above 0'],
  ])('refuses %s', (_, fields, error) => {
    expect(parseGoal({ ...goalForm(null), ...fields })).toEqual({ error });
  });
});

describe('readGoal', () => {
  test('reads new goals, null, and old Macros-only goals', () => {
    expect(readGoal({ calories: 1500, ...blank })).toEqual({ calories: 1500, ...blank });
    expect(readGoal(null)).toBeNull();
    expect(readGoal({ carbs: 200, protein: 150, fat: 60 })).toEqual({ calories: 1940, carbs: 200, protein: 150, fat: 60 });
  });

  test.each([
    ['missing', undefined],
    ['text Macros', { carbs: 'x', protein: 1, fat: 1 }],
    ['some Macros blank', { calories: 1500, carbs: 100, protein: null, fat: null }],
    ['no Calories and no Macros', { ...blank }],
    ['0 Calories', { calories: 0, ...blank }],
  ])('refuses %s', (_, value) => {
    expect(readGoal(value)).toBeUndefined();
  });
});

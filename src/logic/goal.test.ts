import { fillGoal, parseGoal, readGoal } from './goal';

const blank = { carbs: null, protein: null, fat: null };

describe('fillGoal', () => {
  test('keeps a Calories-only goal without Macros', () => {
    expect(fillGoal(1500, blank)).toEqual({ calories: 1500, ...blank });
  });

  test('fills blank Macros from the Calories left, in a 40/30/30 split', () => {
    expect(fillGoal(1500, { ...blank, protein: 10 })).toEqual({ calories: 1500, carbs: 209, protein: 10, fat: 70 });
    expect(fillGoal(2000, { carbs: 200, protein: 150, fat: null })).toEqual({ calories: 2000, carbs: 200, protein: 150, fat: 67 });
  });

  test('takes Calories from Macros when all three are set', () => {
    expect(fillGoal(1500, { carbs: 100, protein: 100, fat: 50 })).toEqual({ calories: 1250, carbs: 100, protein: 100, fat: 50 });
    expect(fillGoal(null, { carbs: 100, protein: 100, fat: 50 })).toEqual({ calories: 1250, carbs: 100, protein: 100, fat: 50 });
  });

  test.each([
    ['no Calories and no Macros', null, blank, 'Set your Calories'],
    ['0 Calories', 0, blank, 'Set your Calories'],
    ['some Macros but no Calories', null, { ...blank, protein: 10 }, 'Set your Calories'],
    ['Macros over the Calories', 500, { ...blank, protein: 200 }, 'Macros come to more than 500 kcal'],
    ['three zero Macros', null, { carbs: 0, protein: 0, fat: 0 }, 'Set at least one above 0'],
  ])('refuses %s', (_, calories, macros, error) => {
    expect(fillGoal(calories, macros)).toEqual({ error });
  });
});

test('parseGoal reads text, commas and blanks', () => {
  expect(parseGoal({ calories: '1500', carbs: '', protein: '10,0', fat: ' ' })).toEqual({ calories: 1500, carbs: 209, protein: 10, fat: 70 });
  expect(parseGoal({ calories: 'abc', carbs: '', protein: '', fat: '' })).toEqual({ error: 'Goal must be numbers of 0 or more' });
  expect(parseGoal({ calories: '1500', carbs: '-1', protein: '', fat: '' })).toEqual({ error: 'Goal must be numbers of 0 or more' });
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

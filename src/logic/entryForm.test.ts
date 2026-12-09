import {
  changeField,
  emptyForm,
  EntryForm,
  fillForm,
  FormField,
  isComplete,
  liveCalories,
  parseEntryForm,
  setBarcode,
} from './entryForm';

const oats = { name: 'Oats', barcode: '123', macros: { carbs: 60, protein: 13, fat: 7 }, grams: 100 };

function typed(form: EntryForm, ...changes: [FormField, string][]): EntryForm {
  return changes.reduce((current, [field, text]) => changeField(current, field, text), form);
}

function macroFields({ carbs, protein, fat }: EntryForm) {
  return { carbs, protein, fat };
}

describe('liveCalories', () => {
  it.each([
    ['all three', { carbs: '80', protein: '269', fat: '77' }, 2089],
    ['carbs alone', { carbs: '100' }, 400],
    ['text as 0', { carbs: 'abc' }, 0],
    ['typed Calories over Macros', { calories: '300', carbs: '100' }, 300],
    ['Macros when Calories are cleared', { calories: '', carbs: '100' }, 400],
    ['decimal comma', { carbs: '62,5' }, 250],
  ])('counts %s', (_, fields, expected) => {
    expect(liveCalories({ ...emptyForm, ...fields })).toBe(expected);
  });
});

describe('scaling by grams', () => {
  it('fills from a filling', () => {
    expect(fillForm(oats)).toMatchObject({ name: 'Oats', barcode: '123', grams: '100', carbs: '60', protein: '13', fat: '7', picked: false });
    expect(fillForm(oats, true).picked).toBe(true);
  });

  it('scales the Macros', () => {
    expect(macroFields(typed(fillForm(oats), ['grams', '200']))).toEqual({ carbs: '120', protein: '26', fat: '14' });
  });

  it('scales Calories typed for a Food missing a Macro, and leaves untyped ones to the Macros', () => {
    const noFat = { ...oats, macros: { carbs: 60, protein: 13 }, calories: 350 };
    expect(typed(fillForm(noFat), ['grams', '200']).calories).toBe('700');
    expect(typed(fillForm(oats), ['grams', '200']).calories).toBeNull();
  });

  it('keeps typed Calories while a Macro is blank', () => {
    expect(typed(fillForm({ name: 'Cake', barcode: null, macros: {}, calories: 350, grams: null }), ['carbs', '90']).calories).toBe('350');
  });

  it('lets Calories follow the Macros once all three are set', () => {
    expect(fillForm({ ...oats, calories: 350 }).calories).toBeNull();
    const cake = typed(emptyForm, ['calories', '350'], ['carbs', '40'], ['protein', '5']);
    expect(cake.calories).toBe('350');
    const full = typed(cake, ['fat', '10']);
    expect(full.calories).toBeNull();
    expect(liveCalories(full)).toBe(270);
    expect(typed(full, ['grams', '200']).calories).toBeNull();
  });

  it('scales all three Macros when Calories change, typed digit by digit', () => {
    const doubled = typed(fillForm(oats), ['calories', '7'], ['calories', '71'], ['calories', '710']);
    expect(macroFields(doubled)).toEqual({ carbs: '120', protein: '26', fat: '14' });
    expect(doubled.calories).toBe('710');
    expect(parseEntryForm(doubled)).toMatchObject({ calories: null, macros: { carbs: 120, protein: 26, fat: 14 } });
  });

  it('scales grams from the Macros a Calories change gave', () => {
    const doubled = typed(fillForm(oats), ['calories', '710'], ['grams', '50']);
    expect(macroFields(doubled)).toEqual({ carbs: '60', protein: '13', fat: '7' });
    expect(doubled.calories).toBeNull();
  });

  it('leaves the Macros while Calories are cleared, then scales from them', () => {
    const form = typed(fillForm(oats), ['calories', ''], ['calories', '710']);
    expect(macroFields(form)).toEqual({ carbs: '120', protein: '26', fat: '14' });
  });

  it('keeps typed Calories when all three Macros are 0', () => {
    expect(typed(emptyForm, ['calories', '5'], ['carbs', '0'], ['protein', '0'], ['fat', '0']).calories).toBe('5');
  });

  it('keeps the Macros while grams is blank or 0, then scales', () => {
    const blank = typed(fillForm(oats), ['grams', '']);
    expect(macroFields(blank)).toEqual({ carbs: '60', protein: '13', fat: '7' });
    expect(macroFields(typed(blank, ['grams', '0']))).toEqual({ carbs: '60', protein: '13', fat: '7' });
    expect(macroFields(typed(blank, ['grams', '200']))).toEqual({ carbs: '120', protein: '26', fat: '14' });
  });

  it('does not drift through rounding', () => {
    expect(macroFields(typed(fillForm(oats), ['grams', '3'], ['grams', '100']))).toEqual({ carbs: '60', protein: '13', fat: '7' });
  });

  it('scales from an edited Macro', () => {
    expect(macroFields(typed(fillForm(oats), ['carbs', '80'], ['grams', '50']))).toEqual({ carbs: '40', protein: '6.5', fat: '3.5' });
  });

  it('keeps the Macros when grams is typed after an estimate without grams', () => {
    const estimated = fillForm({ name: 'Soup', barcode: null, macros: { carbs: 20, protein: 5, fat: 3 }, grams: null });
    expect(macroFields(typed(estimated, ['grams', '200']))).toEqual({ carbs: '20', protein: '5', fat: '3' });
  });

  it('does not scale an empty form', () => {
    expect(typed(emptyForm, ['carbs', '60'], ['grams', '50']).carbs).toBe('60');
  });

  it('leaves a missing fat blank, also after scaling', () => {
    const form = fillForm({ ...oats, macros: { carbs: 60, protein: 13 } });
    expect(form.fat).toBe('');
    expect(typed(form, ['grams', '200']).fat).toBe('');
  });
});

describe('isComplete', () => {
  it.each([
    ['a whole Food', oats, true],
    ['no name', { ...oats, name: undefined }, false],
    ['a blank name', { ...oats, name: ' ' }, false],
    ['a missing Macro', { ...oats, macros: { carbs: 60, protein: 13 } }, false],
    ['only Calories', { ...oats, macros: {}, calories: 250 }, true],
    ['only zeros', { ...oats, macros: { carbs: 0, protein: 0, fat: 0 } }, false],
  ])('judges %s', (_, filling, expected) => {
    expect(isComplete(filling)).toBe(expected);
  });
});

describe('barcode', () => {
  it('setBarcode keeps every typed field', () => {
    const form = typed(emptyForm, ['name', 'Rice'], ['carbs', '28'], ['grams', '150']);
    expect(setBarcode(form, '999')).toEqual({ ...form, barcode: '999' });
  });

  it('renaming drops the barcode only when picked', () => {
    expect(changeField(fillForm(oats, true), 'name', 'Porridge').barcode).toBeNull();
    expect(changeField(fillForm(oats), 'name', 'Porridge').barcode).toBe('123');
  });
});

describe('parseEntryForm', () => {
  const valid = { ...emptyForm, name: ' Oats ', carbs: '80', protein: '269', fat: '77' };

  it('parses a valid form', () => {
    expect(parseEntryForm(valid)).toEqual({ name: 'Oats', barcode: null, macros: { carbs: 80, protein: 269, fat: 77 }, calories: null, grams: null });
  });

  it('keeps blank Macros blank and parses grams', () => {
    expect(parseEntryForm({ ...emptyForm, name: 'Oats', carbs: '10', grams: '2,5' })).toEqual({
      name: 'Oats',
      barcode: null,
      macros: { carbs: 10, protein: null, fat: null },
      calories: null,
      grams: 2.5,
    });
  });

  it('accepts Calories alone', () => {
    expect(parseEntryForm({ ...emptyForm, name: 'Cake', calories: '250' })).toEqual({
      name: 'Cake',
      barcode: null,
      macros: { carbs: null, protein: null, fat: null },
      calories: 250,
      grams: null,
    });
  });

  it.each([
    ['blank name', { name: ' ' }, 'Name is required'],
    ['text Macro', { carbs: 'abc' }, 'Macros must be numbers of 0 or more'],
    ['negative Macro', { fat: '-1' }, 'Macros must be numbers of 0 or more'],
    ['all blank', { carbs: '', protein: '', fat: '' }, 'Enter Calories or at least one Macro'],
    ['all 0', { carbs: '0', protein: '0', fat: '0' }, 'Enter Calories or at least one Macro'],
    ['text Calories', { calories: 'abc' }, 'Calories must be a number of 0 or more'],
    ['0 Calories', { calories: '0' }, 'Enter Calories or at least one Macro'],
    ['0 grams', { grams: '0' }, 'Grams must be more than 0'],
    ['text grams', { grams: 'abc' }, 'Grams must be more than 0'],
  ])('rejects %s', (_, override, error) => {
    expect(parseEntryForm({ ...valid, ...override })).toEqual({ error });
  });
});

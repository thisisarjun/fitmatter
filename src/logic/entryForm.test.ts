import {
  changeField,
  emptyForm,
  EntryForm,
  fillForm,
  FormField,
  liveCalories,
  mergeLookup,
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

describe('mergeLookup', () => {
  const typedForm = typed(emptyForm, ['name', 'Oats'], ['carbs', '30']);

  it('keeps the typed name when the product has none', () => {
    const form = mergeLookup(typedForm, { barcode: '123', macros: { carbs: 60 }, grams: 100 });
    expect(form).toMatchObject({ name: 'Oats', carbs: '60', barcode: '123', grams: '100', picked: false });
  });

  it('keeps and scales a typed Macro the product lacks', () => {
    const form = mergeLookup(typedForm, { name: 'Porridge', barcode: '123', macros: { protein: 13 }, grams: 100 });
    expect(macroFields(form)).toEqual({ carbs: '30', protein: '13', fat: '' });
    expect(macroFields(typed(form, ['grams', '200']))).toEqual({ carbs: '60', protein: '26', fat: '' });
  });

  it('replaces typed values with what the product gives', () => {
    const form = mergeLookup(typedForm, oats);
    expect(form).toMatchObject({ name: 'Oats', carbs: '60', protein: '13', fat: '7' });
  });

  it('keeps a blank Macro blank and an invalid one out of the base', () => {
    const form = mergeLookup(typed(emptyForm, ['carbs', 'abc']), { name: 'Oats', barcode: '123', macros: { protein: 13 }, grams: 100 });
    expect(macroFields(form)).toEqual({ carbs: 'abc', protein: '13', fat: '' });
    expect(form.base).toEqual({ macros: { protein: 13 }, grams: 100 });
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
    expect(parseEntryForm(valid)).toEqual({ name: 'Oats', barcode: null, macros: { carbs: 80, protein: 269, fat: 77 }, grams: null });
  });

  it('treats blank Macros as 0 and parses grams', () => {
    expect(parseEntryForm({ ...emptyForm, name: 'Oats', carbs: '10', grams: '2,5' })).toEqual({
      name: 'Oats',
      barcode: null,
      macros: { carbs: 10, protein: 0, fat: 0 },
      grams: 2.5,
    });
  });

  it.each([
    ['blank name', { name: ' ' }, 'Name is required'],
    ['text Macro', { carbs: 'abc' }, 'Macros must be numbers of 0 or more'],
    ['negative Macro', { fat: '-1' }, 'Macros must be numbers of 0 or more'],
    ['all blank', { carbs: '', protein: '', fat: '' }, 'Enter at least one Macro'],
    ['all 0', { carbs: '0', protein: '0', fat: '0' }, 'Enter at least one Macro'],
    ['0 grams', { grams: '0' }, 'Grams must be more than 0'],
    ['text grams', { grams: 'abc' }, 'Grams must be more than 0'],
  ])('rejects %s', (_, override, error) => {
    expect(parseEntryForm({ ...valid, ...override })).toEqual({ error });
  });
});

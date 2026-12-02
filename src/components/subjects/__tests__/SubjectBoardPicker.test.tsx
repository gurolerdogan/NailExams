/* R11 — SubjectBoardPicker tap flows: auto-select, board sheet, "Not sure yet", cap, search. */

import React, { useState } from 'react';
import { Alert, Text, TextInput } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import SubjectBoardPicker from '../SubjectBoardPicker';
import { ONBOARDING_PICKER_COLORS } from '../pickerColors';
import type { SubjectPick } from '../subjectPicks';
import type { ExamLevel } from '../../../types/models';

// Hoisted by babel-jest; written after the imports for import/first.
jest.mock('../../../services/purchases/purchasesService', () => ({}));

function texts(r: ReactTestRenderer): string[] {
  return r.root.findAllByType(Text).map((t) => {
    const c = t.props.children;
    return Array.isArray(c) ? c.join('') : String(c);
  });
}

function pressLabel(r: ReactTestRenderer, label: string) {
  const hits = r.root
    .findAll((n) => typeof n.props.onPress === 'function')
    .filter((p) =>
      p.findAllByType(Text).some((t) => {
        const c = t.props.children;
        return (Array.isArray(c) ? c.join('') : String(c)) === label;
      }),
    );
  if (hits.length === 0) throw new Error(`No pressable "${label}"`);
  // Innermost match: the row itself, not the sheet backdrop that wraps it.
  act(() => hits[hits.length - 1].props.onPress());
}

function setup(level: ExamLevel, initial: SubjectPick[] = []) {
  const changes: SubjectPick[][] = [];
  const shown: string[] = [];
  const picked: SubjectPick[] = [];
  function Host() {
    const [picks, setPicks] = useState(initial);
    return (
      <SubjectBoardPicker
        level={level}
        picks={picks}
        onChange={(p) => {
          changes.push(p);
          setPicks(p);
        }}
        colors={ONBOARDING_PICKER_COLORS}
        onSheetShown={(e) => shown.push(e.subject)}
        onPicked={(p) => picked.push(p)}
      />
    );
  }
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(<Host />);
  });
  const last = () => changes[changes.length - 1] ?? initial;
  return { r, last, shown, picked };
}

describe('SubjectBoardPicker', () => {
  beforeEach(() => jest.spyOn(Alert, 'alert').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it('lists Popular first, then All subjects without repeats', () => {
    const { r } = setup('GCSE');
    const t = texts(r);
    expect(t.indexOf('Popular')).toBeLessThan(t.indexOf('All subjects'));
    expect(t.filter((x) => x === 'Maths')).toHaveLength(1);
    expect(t).not.toContain('AQA Maths');
  });

  it('single-board subject is selected straight away with no sheet', () => {
    const { r, last, shown, picked } = setup('GCSE');
    pressLabel(r, 'Sociology');
    expect(last()).toEqual([
      { subject: 'Sociology', board: 'AQA', catalogName: 'AQA Sociology', notSure: false },
    ]);
    expect(shown).toEqual([]);
    expect(picked).toHaveLength(1);
    expect(texts(r)).toContain(' · AQA');
  });

  it('multi-board subject opens the sheet with only its boards; picking one adds the chip', () => {
    const { r, last, shown } = setup('GCSE');
    pressLabel(r, 'French');
    expect(shown).toEqual(['French']);
    const t = texts(r);
    expect(t).toContain('French: which exam board?');
    expect(t).toContain('Edexcel (Pearson)');
    expect(t).not.toContain('OCR');
    pressLabel(r, 'Edexcel (Pearson)');
    expect(last()).toEqual([
      { subject: 'French', board: 'Edexcel', catalogName: 'Edexcel French', notSure: false },
    ]);
    expect(texts(r)).not.toContain('French: which exam board?');
  });

  it('"Not sure yet" picks the default board and marks it to confirm', () => {
    const { r, last, picked } = setup('GCSE');
    pressLabel(r, 'Maths');
    expect(texts(r)).toContain("We'll use Edexcel for now. You can change it later in Settings.");
    pressLabel(r, 'Not sure yet');
    expect(last()).toEqual([
      { subject: 'Maths', board: 'Edexcel', catalogName: 'Edexcel Math', notSure: true },
    ]);
    expect(picked[0]).toMatchObject({ board: 'Edexcel', notSure: true });
    expect(texts(r)).toContain(' · Edexcel · to confirm');
  });

  it('reopening a selected subject offers Remove subject', () => {
    const { r, last } = setup('A_LEVEL', [
      { subject: 'Maths', board: 'AQA', catalogName: 'AQA Maths', notSure: false },
    ]);
    pressLabel(r, 'Maths');
    expect(texts(r)).toContain('Remove subject');
    pressLabel(r, 'Remove subject');
    expect(last()).toEqual([]);
  });

  it('A-Level cap: a 6th subject shows the cap message instead of the sheet', () => {
    const five: SubjectPick[] = ['Maths', 'Biology', 'Chemistry', 'Physics', 'History'].map(
      (s) => ({
        subject: s,
        board: 'AQA',
        catalogName: `AQA ${s}`,
        notSure: false,
      }),
    );
    const { r, shown } = setup('A_LEVEL', five);
    pressLabel(r, 'Psychology');
    expect(shown).toEqual([]);
    expect(Alert.alert).toHaveBeenCalledWith('5 is the max', expect.any(String), expect.any(Array));
  });

  it('search filters with aliases and shows the no-result copy', () => {
    const { r } = setup('GCSE');
    const input = r.root.findAllByType(TextInput)[0];
    act(() => input.props.onChangeText('comp sci'));
    let t = texts(r);
    expect(t).toContain('Computer Science');
    expect(t).not.toContain('Popular');
    act(() => input.props.onChangeText('zzz'));
    t = texts(r);
    expect(t).toContain('No subject called "zzz" yet.');
  });
  it('Accounting (IAL only) always shows the sheet, with no "Not sure yet"', () => {
    const { r, last, shown } = setup('A_LEVEL');
    pressLabel(r, 'Accounting');
    expect(shown).toEqual(['Accounting']);
    const t = texts(r);
    expect(t).toContain('We have the International A Level (Pearson Edexcel) for this one so far.');
    expect(t).not.toContain('Not sure yet');
    pressLabel(r, 'Pearson Edexcel International');
    expect(last()).toEqual([
      {
        subject: 'Accounting',
        board: 'Edexcel International',
        catalogName: 'Edexcel International Accounting',
        notSure: false,
      },
    ]);
    expect(texts(r)).toContain(' · Edexcel Intl');
  });

  it('A-Level Maths sheet: Edexcel is "UK A Level", IAL row has its subtitle', () => {
    const { r } = setup('A_LEVEL');
    pressLabel(r, 'Maths');
    const t = texts(r);
    expect(t).toContain('UK A Level');
    expect(t).toContain('International A Level. Units like P1, M1 or Unit 4');
  });
});

/* 2.0 Ready pane (R4/R5): final copy + SE layout rules (org/specs/2.0-readiness-copy.md). */
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import ReadinessPane from '../ReadinessPane';
import { defaultTheme } from '../../../themes';
import type { PaperMarks } from '../../../utils/marksReadiness';
import type { Subject } from '../../../types/models';

const subject: Subject = {
  id: 's1',
  name: 'AQA Maths',
  examLevel: 'A_LEVEL',
  createdAt: 0,
  updatedAt: 0,
};

function row(id: string, over: Partial<PaperMarks> = {}): PaperMarks {
  return {
    subjectId: 's1',
    subjectName: 'AQA Maths',
    paper: { id, name: `Paper ${id}`, short: id.toUpperCase(), topics: 'ALL' },
    key: `s1:${id}`,
    topics: [],
    state: 'shown',
    percent: 42,
    color: '#FAC775',
    mass: 60,
    earned: 25,
    available: 60,
    marksToShow: 0,
    date: null,
    daysUntil: null,
    hidden: false,
    ...over,
  };
}

function texts(r: ReactTestRenderer): string[] {
  return r.root.findAllByType(Text).map((t) => {
    const c = t.props.children;
    return Array.isArray(c) ? c.join('') : String(c);
  });
}

function render(rows: PaperMarks[], s: Subject = subject) {
  const onPressBar = jest.fn();
  const onPressHeader = jest.fn();
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(
      <ReadinessPane
        subject={s}
        paletteIdx={0}
        rows={rows}
        theme={defaultTheme}
        onPressBar={onPressBar}
        onPressHeader={onPressHeader}
      />,
    );
  });
  return { r, onPressBar, onPressHeader };
}

const a11y = (paper: string, pct: number, when: string) =>
  `Maths Paper ${paper}, ${pct} percent ready, ${when}. Double tap for details.`;

describe('ReadinessPane', () => {
  it('header: subject without board + board caption; bars: % above, two lines below', () => {
    const { r } = render([row('p1', { daysUntil: 23, date: '2026-12-25' }), row('p2')]);
    const t = texts(r);
    expect(t).toEqual(
      expect.arrayContaining(['Maths', 'AQA', '42%', 'P1', '23d', 'P2', 'no date']),
    );
    expect(t).not.toContain('AQA Maths');
    expect(t).not.toContain('· no marks yet');
  });

  it('date passed → "done"; today → "today"', () => {
    const t = texts(render([row('p1', { daysUntil: -2 }), row('p2', { daysUntil: 0 })]).r);
    expect(t).toEqual(expect.arrayContaining(['done', 'today']));
  });

  const empty = { state: 'none', percent: null, color: null, mass: 0, earned: 0, available: 0 };
  const early = { state: 'early', percent: null, color: null, mass: 8, earned: 5, available: 8 };
  const coloured = (r: ReactTestRenderer) =>
    r.root.findAll((n) => {
      const st = Object.assign({}, ...[n.props.style].flat());
      return typeof n.type === 'string' && /^#/.test(st.backgroundColor ?? '') && st.height != null;
    });

  it('no marks yet → empty track, no 0% and no colour; early → "early", no %', () => {
    const { r } = render([row('p1', empty as never), row('p2', early as never), row('p3')]);
    const t = texts(r);
    expect(t).toEqual(expect.arrayContaining(['·', 'early', '42%', '· no marks yet']));
    expect(t).not.toContain('0%');
    expect(t).not.toContain('null%');
    expect(coloured(r)).toHaveLength(1); // only p3's fill
    expect(coloured(render([row('p1', empty as never), row('p2', early as never)]).r)).toEqual([]);
    expect(
      r.root.findByProps({
        accessibilityLabel:
          'Maths Paper p2, early, so far 5 out of 8 marks, no exam date set. Double tap for details.',
      }),
    ).toBeTruthy();
  });

  it('compact pane spells the state out', () => {
    expect(texts(render([row('all', empty as never)]).r)).toContain('no marks yet');
    expect(texts(render([row('all', early as never)]).r)).toContain('early');
  });

  it('hidden papers are left out behind "n hidden · Show"', () => {
    const { r } = render([row('p1'), row('p2', { hidden: true })]);
    expect(texts(r)).not.toContain('P2');
    expect(texts(r)).toContain('1 hidden · Show');
    act(() => {
      r.root.findByProps({ accessibilityLabel: 'Show 1 hidden papers' }).props.onPress();
    });
    expect(texts(r)).toContain('P2');
  });

  it('every paper hidden → "All papers hidden · Show"', () => {
    const { r } = render([row('p1', { hidden: true }), row('p2', { hidden: true })]);
    expect(texts(r)).toContain('All papers hidden · Show');
  });

  it('bar tap → that paper; header tap → topics; a11y label per copy spec', () => {
    const { r, onPressBar, onPressHeader } = render([row('p1'), row('p2', { daysUntil: 9 })]);
    act(() => {
      r.root.findByProps({ accessibilityLabel: a11y('p2', 42, '9 days to go') }).props.onPress();
    });
    expect(onPressBar).toHaveBeenCalledWith(expect.objectContaining({ key: 's1:p2' }));
    expect(
      r.root.findByProps({ accessibilityLabel: a11y('p1', 42, 'no exam date set') }),
    ).toBeTruthy();
    act(() => {
      r.root.findByProps({ accessibilityLabel: 'Maths topics' }).props.onPress();
    });
    expect(onPressHeader).toHaveBeenCalled();
  });

  it('single-paper (fallback) subject renders compact: one horizontal bar, %, countdown', () => {
    const gcse: Subject = {
      ...subject,
      name: 'AQA Food Preparation and Nutrition',
      examLevel: 'GCSE',
    };
    const { r, onPressBar } = render([row('all', { daysUntil: 40 })], gcse);
    const t = texts(r);
    expect(t).toEqual(expect.arrayContaining(['Food Prep and Nutrition', '42%', '40d']));
    expect(t).not.toContain('ALL');
    act(() => {
      r.root
        .findAll(
          (n) =>
            typeof n.props.accessibilityLabel === 'string' &&
            n.props.accessibilityLabel.includes('percent ready'),
        )[0]
        .props.onPress();
    });
    expect(onPressBar).toHaveBeenCalled();
  });

  it('6 IAL units: short code never ellipsized (shrinks instead)', () => {
    const ial: Subject = { ...subject, name: 'Edexcel International Further Maths' };
    const { r } = render(
      ['FP1', 'FP2', 'FP3', 'M2', 'M3', 'S2'].map((id) => row(id, { daysUntil: 40 })),
      ial,
    );
    const label = r.root.findAllByType(Text).find((n) => n.props.children === 'FP3')!;
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(texts(r)).toEqual(expect.arrayContaining(['Further Maths', 'Edexcel Intl']));
  });
});

describe('QA R6-8: "board?" for a subject added with "Not sure yet"', () => {
  it('shows "AQA · board?" and opens Edit subjects on tap; confirmed boards show plain', () => {
    const onPressBoard = jest.fn();
    let r!: ReactTestRenderer;
    act(() => {
      r = TestRenderer.create(
        <ReadinessPane
          subject={{ ...subject, boardUnconfirmed: true }}
          paletteIdx={0}
          rows={[row('p1'), row('p2')]}
          theme={defaultTheme}
          onPressBar={jest.fn()}
          onPressHeader={jest.fn()}
          onPressBoard={onPressBoard}
        />,
      );
    });
    expect(texts(r)).toContain('AQA · board?');
    act(() => {
      r.root
        .findByProps({
          accessibilityLabel:
            'Maths: board AQA not confirmed yet. Double tap to check it in Edit subjects.',
        })
        .props.onPress();
    });
    expect(onPressBoard).toHaveBeenCalled();
    expect(texts(render([row('p1'), row('p2')]).r)).not.toContain('AQA · board?');
  });
});

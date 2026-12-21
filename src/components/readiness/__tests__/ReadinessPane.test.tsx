/* 2.0 Ready pane (R4/R5): final copy + SE layout rules (org/specs/2.0-readiness-copy.md). */
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import ReadinessPane from '../ReadinessPane';
import { GoIcon } from '../../ui/Screen';
import StepBars from '../../ui/StepBars';
import { defaultTheme } from '../../../themes';
import type { PaperMarks } from '../../../utils/marksReadiness';
import type { Subject } from '../../../types/models';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../../context/ThemeContext', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { defaultTheme: theme } = require('../../../themes');
  return { useTheme: () => ({ theme }) };
});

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
    tried: 71,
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

function render(
  rows: PaperMarks[],
  s: Subject = subject,
  extra: Partial<React.ComponentProps<typeof ReadinessPane>> = {},
) {
  const onPressBar = jest.fn();
  const onPressHeader = jest.fn();
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(
      <ReadinessPane
        subject={s}
        rows={rows}
        theme={defaultTheme}
        onPressBar={onPressBar}
        onPressHeader={onPressHeader}
        {...extra}
      />,
    );
  });
  return { r, onPressBar, onPressHeader };
}

const a11y = (paper: string, pct: number, when: string) =>
  `Maths Paper ${paper}, ${pct} percent ready, getting 71 percent on what you've tried, ${when}. Double tap for details.`;

describe('ReadinessPane', () => {
  it('header: subject without board + board caption; bars: % above, two lines below', () => {
    const { r } = render([row('p1', { daysUntil: 23, date: '2026-12-25' }), row('p2')]);
    const t = texts(r);
    expect(t).toEqual(
      expect.arrayContaining(['Maths', 'AQA', '42%', 'P1', '23 days', 'P2', 'no date']),
    );
    expect(t).not.toContain('AQA Maths');
    expect(t.some((x) => x.includes('to see'))).toBe(false); // every bar has a %: no hint
  });

  it('date passed → "done"; today → "today"', () => {
    const t = texts(render([row('p1', { daysUntil: -2 }), row('p2', { daysUntil: 0 })]).r);
    expect(t).toEqual(expect.arrayContaining(['done', 'today']));
  });

  const empty = {
    state: 'none',
    percent: null,
    color: null,
    mass: 0,
    earned: 0,
    available: 0,
    marksToShow: 20,
  };
  const early = {
    state: 'early',
    percent: null,
    color: null,
    mass: 8,
    earned: 5,
    available: 8,
    marksToShow: 12,
  };
  /** What each paper's five bars were given: null = all grey. */
  const bars = (r: ReactTestRenderer) => r.root.findAllByType(StepBars).map((n) => n.props.percent);

  it('no marks yet or too few → marks to go, grey bars, no %', () => {
    const { r } = render([row('p1', empty as never), row('p2', early as never), row('p3')]);
    const t = texts(r);
    expect(t).toEqual(
      expect.arrayContaining([
        '20 more marks',
        '12 more marks',
        '42%',
        '12 more marks of P2 to see your %',
      ]),
    );
    expect(t).not.toContain('early');
    expect(t.some((x) => /^\d+\/\d+$/.test(x))).toBe(false); // never x/20: it reads as a score
    expect(t).not.toContain('0%');
    expect(t).not.toContain('null%');
    expect(bars(r)).toEqual([null, null, 42]);
    expect(bars(render([row('p1', empty as never), row('p2', early as never)]).r)).toEqual([
      null,
      null,
    ]);
    expect(
      r.root.findByProps({
        accessibilityLabel:
          'Maths Paper p2, 12 more marks to see a percent, no exam date set. Double tap for details.',
      }),
    ).toBeTruthy();
  });

  it('compact pane: progress to a % and one line saying how far', () => {
    const none = texts(render([row('all', empty as never)]).r);
    expect(none).toEqual(
      expect.arrayContaining([
        '20 more marks',
        'Log 20 marks of Maths questions to see how ready you are',
      ]),
    );
    const some = texts(render([row('all', early as never)]).r);
    expect(some).toEqual(expect.arrayContaining(['12 more marks', '12 more marks to see your %']));
  });

  it('empty pane names the paper and the real number; the hint follows the paper closest to a %', () => {
    const t = texts(render([row('p1', empty as never), row('p2', empty as never)]).r);
    expect(t).toContain('Log 20 marks of P1 questions to see how ready you are');
    const closer = { ...early, available: 15, marksToShow: 5 };
    const t2 = texts(
      render([row('p1', early as never), row('p2', closer as never), row('p3', empty as never)]).r,
    );
    expect(t2).toContain('5 more marks of P2 to see your %');
    expect(t2.filter((x) => x.includes('to see'))).toHaveLength(1);
    // Another paper already shows a %: the empty one asks for "its %".
    const t3 = texts(render([row('p1'), row('p2', empty as never)]).r);
    expect(t3).toContain('Log 20 marks of P2 questions to see its %');
    // A hidden paper never drives the hint.
    const t4 = texts(
      render([row('p1'), row('p2', { ...(empty as Partial<PaperMarks>), hidden: true })]).r,
    );
    expect(t4.some((x) => x.includes('to see'))).toBe(false);
  });

  it('"20 more marks" in six cards shrinks to fit one line, capped at 1.3× (QA R2, R3)', () => {
    const ial: Subject = { ...subject, name: 'Edexcel International Maths' };
    const { r } = render(
      ['P1', 'P2', 'P3', 'P4', 'M1', 'S1'].map((id) => row(id.toLowerCase(), empty as never)),
      ial,
    );
    const labels = r.root.findAllByType(Text).filter((n) => n.props.children === '20 more marks');
    expect(labels).toHaveLength(6);
    for (const l of labels) {
      expect(l.props.numberOfLines).toBe(1);
      expect(l.props.adjustsFontSizeToFit).toBe(true);
      expect(l.props.maxFontSizeMultiplier).toBe(1.3);
    }
  });

  it('every card has its own arrow, so it reads as tappable', () => {
    expect(render([row('p1'), row('p2')]).r.root.findAllByType(GoIcon)).toHaveLength(2);
    expect(render([row('all')]).r.root.findAllByType(GoIcon)).toHaveLength(1);
  });

  it('"62% = …" explains the % once, in the pane it is given, and "Got it" reports back', () => {
    const done = jest.fn();
    const { r } = render([row('p1', { percent: 62 }), row('p2')], subject, {
      percentNoteFor: row('p1', { percent: 62 }),
      onPercentNoteDone: done,
    });
    expect(texts(r)).toContain(
      "62% ready counts how much of P1 you've covered, and how well it went. It goes up as you log more.",
    );
    act(() => {
      r.root.findByProps({ accessibilityLabel: 'Got it. Hide this explanation' }).props.onPress();
    });
    expect(done).toHaveBeenCalled();
    const whole = texts(
      render([row('all', { percent: 55 })], subject, {
        percentNoteFor: row('all', { percent: 55 }),
      }).r,
    );
    expect(whole).toContain(
      "55% ready counts how much of Maths you've covered, and how well it went. It goes up as you log more.",
    );
    expect(texts(render([row('p1')]).r).some((x) => x.includes('% ='))).toBe(false);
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
    expect(t).toEqual(expect.arrayContaining(['Food Prep and Nutrition', '42%', '40 days']));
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

/* 2.0 Ready pane (R4/R5): final copy + SE layout rules (org/specs/2.0-readiness-copy.md). */
import React from 'react';
import { Text, View } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import ReadinessPane from '../ReadinessPane';
import { defaultTheme } from '../../../themes';
import type { PaperReadiness } from '../../../utils/readiness';
import type { Subject } from '../../../types/models';

const subject: Subject = {
  id: 's1',
  name: 'AQA Maths',
  examLevel: 'A_LEVEL',
  createdAt: 0,
  updatedAt: 0,
};

function row(id: string, over: Partial<PaperReadiness> = {}): PaperReadiness {
  return {
    subjectId: 's1',
    paper: { id, name: `Paper ${id}`, short: id.toUpperCase(), topics: 'ALL' },
    key: `s1:${id}`,
    topics: [],
    readiness: 0.42,
    percent: 42,
    color: '#FAC775',
    checkedIn: 1,
    total: 3,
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

function render(rows: PaperReadiness[], anyCheckedIn = true, s: Subject = subject) {
  const onPressBar = jest.fn();
  const onPressHeader = jest.fn();
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(
      <ReadinessPane
        subject={s}
        paletteIdx={0}
        rows={rows}
        anyCheckedIn={anyCheckedIn}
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
    expect(t).not.toContain('Check in a topic to start');
  });

  it('date passed → "done"; today → "today"', () => {
    const t = texts(render([row('p1', { daysUntil: -2 }), row('p2', { daysUntil: 0 })]).r);
    expect(t).toEqual(expect.arrayContaining(['done', 'today']));
  });

  it('nothing checked in → grey track, no coloured fill, plus the start hint', () => {
    const { r } = render(
      [
        row('p1', { percent: 0, readiness: 0, checkedIn: 0 }),
        row('p2', { percent: 0, readiness: 0, checkedIn: 0 }),
      ],
      false,
    );
    expect(texts(r)).toEqual(expect.arrayContaining(['0%', 'Check in a topic to start']));
    const fills = r.root.findAll(
      (n) =>
        n.type === View &&
        [n.props.style].flat().some((st: any) => st?.backgroundColor === '#FAC775'),
    );
    expect(fills).toHaveLength(0);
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
    const { r, onPressBar } = render([row('all', { daysUntil: 40 })], true, gcse);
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
      true,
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
          anyCheckedIn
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

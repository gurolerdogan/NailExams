/* 2.0 Ready pane (R4): bars, labels, empty state, hidden papers. */
import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import ReadinessPane from '../ReadinessPane';
import { defaultTheme } from '../../../themes';
import type { PaperReadiness } from '../../../utils/readiness';
import type { Subject } from '../../../types/models';

const subject: Subject = { id: 's1', name: 'AQA Maths', examLevel: 'A_LEVEL', createdAt: 0, updatedAt: 0 };

function row(id: string, over: Partial<PaperReadiness> = {}): PaperReadiness {
  return {
    subjectId: 's1', paper: { id, name: `Paper ${id}`, short: id.toUpperCase(), topics: 'ALL' }, key: `s1:${id}`,
    topics: [], readiness: 0.42, percent: 42, color: '#FAC775', checkedIn: 1, total: 3,
    date: null, daysUntil: null, hidden: false, ...over,
  };
}

function texts(r: ReactTestRenderer): string[] {
  return r.root.findAllByType(Text).map((t) => {
    const c = t.props.children;
    return Array.isArray(c) ? c.join('') : String(c);
  });
}

function render(rows: PaperReadiness[], anyCheckedIn = true) {
  const onPressBar = jest.fn();
  const onPressHeader = jest.fn();
  let r!: ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(
      <ReadinessPane
        subject={subject} paletteIdx={0} rows={rows} anyCheckedIn={anyCheckedIn}
        theme={defaultTheme} onPressBar={onPressBar} onPressHeader={onPressHeader}
      />,
    );
  });
  return { r, onPressBar, onPressHeader };
}

describe('ReadinessPane', () => {
  it('one bar per paper: % above, "P1 · 23d" / "no date" below', () => {
    const { r } = render([row('p1', { daysUntil: 23, date: '2026-12-25' }), row('p2')]);
    const t = texts(r);
    expect(t).toEqual(expect.arrayContaining(['AQA Maths', '42%', 'P1 · 23d', 'P2 · no date']));
    expect(t).not.toContain('Check in a topic to start');
  });

  it('no checked-in topics → bars at 0% plus the start hint', () => {
    const { r } = render([row('all', { percent: 0, readiness: 0 })], false);
    expect(texts(r)).toEqual(expect.arrayContaining(['0%', 'Check in a topic to start']));
  });

  it('hidden papers are left out behind a chip that shows them', () => {
    const { r } = render([row('p1'), row('p2', { hidden: true })]);
    expect(texts(r)).not.toContain('P2 · no date');
    expect(texts(r)).toContain('1 hidden');
    act(() => { r.root.findByProps({ accessibilityLabel: 'Show 1 hidden papers' }).props.onPress(); });
    expect(texts(r)).toContain('P2 · no date');
  });

  it('bar tap → that paper; header tap → topics', () => {
    const { r, onPressBar, onPressHeader } = render([row('p1'), row('p2')]);
    act(() => { r.root.findByProps({ accessibilityLabel: 'Paper p2: 42% ready, no date' }).props.onPress(); });
    expect(onPressBar).toHaveBeenCalledWith(expect.objectContaining({ key: 's1:p2' }));
    act(() => { r.root.findByProps({ accessibilityLabel: 'AQA Maths topics' }).props.onPress(); });
    expect(onPressHeader).toHaveBeenCalled();
  });

  it('many papers (IAL units) stack the label on two lines', () => {
    const { r } = render(['u1', 'u2', 'u3', 'u4', 'u5', 'u6'].map((id) => row(id, { daysUntil: 40 })));
    const t = texts(r);
    expect(t).toEqual(expect.arrayContaining(['U1', '40d']));
    expect(t).not.toContain('U1 · 40d');
  });
});

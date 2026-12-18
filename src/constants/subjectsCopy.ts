import type { SelfMark } from '../types/blurt';
import type { TopicScore } from '../utils/marksReadiness';

const MARKS: Record<SelfMark, string> = { most: 'most of it', some: 'some', not_much: 'not much' };

/** Subjects tab and topic sheet (org/specs/2.0-beta/ux.md §5). */
export const SUBJECTS_COPY = {
  title: 'Subjects',
  pages: 'Your pages ›',
  pagesShort: 'Your pages',
  back: '‹ Back',
  emptyTitle: 'No subjects yet',
  emptyBody: "Add the subjects you're sitting and their topics show up here.",
  emptyCta: 'Add subjects',
  noTopicsTitle: 'No topics yet',
  noTopicsBody:
    'Remove this subject and add it again in Settings → Edit subjects to load its topics.',
  coverage: (covered: number, total: number) => `Marks on ${covered}/${total} topics`,
  early: 'few marks yet',
  noMarks: 'no marks yet',
  score: (s: Pick<TopicScore, 'state' | 'percent' | 'sizeUnknown' | 'leak'> | undefined) =>
    !s || s.state === 'none'
      ? 'no marks yet'
      : s.sizeUnknown
        ? `−${Math.max(1, Math.round(s.leak))}`
        : s.state === 'early'
          ? 'few marks yet'
          : `${s.percent}%`,
  felt: (confidence: number) => `felt ${confidence}/5`,
  blurted: (daysAgo: number, mark: SelfMark) =>
    `Blurted ${daysAgo <= 0 ? 'today' : `${daysAgo}d ago`} · ${MARKS[mark]}`,

  sheetLog: 'Log marks on this topic',
  sheetBlurt: 'Blurt it',
  sheetRate: 'Rate how it feels',
  sheetMore: 'More',
  sheetMoreA11y: 'More: blurt it, or rate how it feels',
  sheetMoreRateA11y: 'More: rate how it feels',
  sheetPages: 'Your pages for this topic ›',
  sheetState: {
    none: 'No marks on this topic yet.',
    early: 'A few marks in. Log a bit more on it to see a %.',
    sizeUnknown: (lost: number) =>
      `You've dropped about ${lost} mark${lost === 1 ? '' : 's'} on this lately. No %, because a question was logged without its total.`,
    shown: (pct: number) => `You're getting ${pct}% of the marks on this lately.`,
  },
  close: 'Close',
};

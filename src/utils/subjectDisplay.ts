/**
 * Display names for the readiness surfaces (2.0 copy, R2): the subject without its board
 * ("Chemistry", not "AQA Chemistry") plus a short board caption.
 *
 * Stored subject names stay "<Board> <Subject>". "Edexcel International" must match before
 * "Edexcel". The R11 subject index may later own this; keep the two consistent.
 */

const BOARDS: { prefix: string; short: string }[] = [
  { prefix: 'Edexcel International ', short: 'Edexcel Intl' },
  { prefix: 'AQA ', short: 'AQA' },
  { prefix: 'Edexcel ', short: 'Edexcel' },
  { prefix: 'OCR ', short: 'OCR' },
];

/** Names too long for a pane header at iPhone SE width (copy spec, layout rule 4). */
const SHORT_NAMES: Record<string, string> = {
  'Food Preparation and Nutrition': 'Food Prep and Nutrition',
};

function split(stored: string): { board: string | null; subject: string } {
  for (const b of BOARDS) {
    if (stored.startsWith(b.prefix))
      return { board: b.short, subject: stored.slice(b.prefix.length) };
  }
  return { board: null, subject: stored };
}

/** "AQA Food Preparation and Nutrition" → "Food Prep and Nutrition"; unknown boards → as stored. */
export function subjectDisplayName(stored: string): string {
  const { subject } = split(stored);
  return SHORT_NAMES[subject] ?? subject;
}

/** "AQA" / "Edexcel" / "OCR" / "Edexcel Intl", or null (legacy unbranded subjects). */
export function boardShort(stored: string): string | null {
  return split(stored).board;
}

export function isInternationalSubject(stored: string): boolean {
  return stored.startsWith(BOARDS[0].prefix);
}

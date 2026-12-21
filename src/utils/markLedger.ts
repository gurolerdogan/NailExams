import type { MarkEntry, RedoItem } from '../types/marks';
import { WHOLE_SUBJECT_PAPER_ID } from '../data/paperMap';
import { questionMarks } from '../data/paperQuestions';
import { questionTopics } from '../data/questionTopics';
import { clearedAt } from './redo';

/**
 * Every question's marks, once. Pure and computed each time: nothing extra is stored.
 *
 * Logs are read oldest first. The first time a question is logged its marks are banked. Logged again
 * (the same paper and year), only what is better than before counts, as marks won back, exactly like
 * a cleared redo. So the same paper logged twice never banks its marks twice.
 *
 * Each question's marks also go to topics: from the question labels when the paper has them
 * (data/questionTopics.ts), else from what the student tapped, with the rest spread over the paper's
 * other topics by their usual share.
 */

/** Questions on a paper we know nothing about. Only used to tell first goes from second goes. */
const UNKNOWN_QUESTIONS = 12;
const MAX_TYPED_QUESTION = 60;
const EPS = 1e-9;

/** What the ledger needs to know about a paper to share marks out over its topics. */
export type PaperTopics = {
  /** Marks a topic usually gets on one paper. Its keys are the paper's topics. */
  typical: Map<string, number>;
  /** Topic id by catalogue name, for the question labels. */
  idByName: Map<string, string>;
};

export type LedgerCell = {
  /** Null when nothing is known about the paper's topics. */
  topicId: string | null;
  available: number;
  /** Got the first time. */
  earned: number;
  /** Got back since, on a second go or a redo. */
  won: number;
  /** When it was first logged. */
  ts: number;
};

/** One save or cleared redo: whole marks. */
export type MarkGain = { ts: number; banked: number; wonBack: number; entryId: string };

export type Ledger = { cells: LedgerCell[]; gains: MarkGain[] };

// ─── Which questions a log is about ────────────────────────────────────────────

/** "Q4–6, 9" → [4, 5, 6, 9]. Null when it isn't only question numbers up to `count` ("6b"). */
export function parseQuestions(text: string, count: number): number[] | null {
  const out = new Set<number>();
  const clean = text.replace(/[\sq.]/gi, '').replace(/[–—]/g, '-');
  if (!clean) return [];
  for (const part of clean.split(',')) {
    const m = /^(\d{1,2})(?:-(\d{1,2}))?$/.exec(part);
    if (!m) return null;
    const [from, to] = [Number(m[1]), Number(m[2] ?? m[1])];
    if (from < 1 || to < from || to > count) return null;
    for (let q = from; q <= to; q++) out.add(q);
  }
  return [...out].sort((a, b) => a - b);
}

export type Sitting = Pick<
  MarkEntry,
  'subjectId' | 'paperId' | 'kind' | 'source' | 'series' | 'questions'
> & { lostQuestions?: MarkEntry['lostQuestions'] };

/**
 * The same key = the same printed paper. Null when that can't be told: school mocks, no year, and
 * "Whole subject" (one year there is several papers).
 */
export function sittingKey(e: Omit<Sitting, 'kind' | 'questions'>): string | null {
  if (e.paperId === WHOLE_SUBJECT_PAPER_ID) return null;
  const year = e.source === 'specimen' ? 'specimen' : e.source === 'past_paper' ? e.series : null;
  return year ? `${e.subjectId}/${e.paperId}/${year}` : null;
}

const known = (e: Pick<Sitting, 'source' | 'paperId' | 'series'>) =>
  e.source === 'past_paper' ? questionMarks(e.paperId, e.series) : undefined;

/** "6b" → 6. 0 when there is no number. */
const numberOf = (q: string) => Number(/\d+/.exec(q)?.[0] ?? 0);

/** Question numbers of a log. Null when the student didn't say, or not in a way we can match. */
export function questionsOf(e: Sitting): number[] | null {
  const worth = known(e);
  if (e.kind === 'paper') {
    const rows = (e.lostQuestions ?? []).map((r) => numberOf(r.q));
    const count = worth?.length ?? Math.max(UNKNOWN_QUESTIONS, ...rows);
    return Array.from({ length: count }, (_, i) => i + 1);
  }
  const typed = parseQuestions(e.questions ?? '', worth?.length ?? MAX_TYPED_QUESTION);
  return typed?.length ? typed : null;
}

// ─── One log, question by question ─────────────────────────────────────────────

type Cell = { topicId: string | null; available: number; lost: number };
type Shape = {
  questions: Map<number, Cell[]>;
  /** Dropped marks the student didn't put on any question or topic. */
  unplaced: number;
  /** The topics come from the question labels, not from a guess. */
  labelled: boolean;
};

const sum = (xs: Iterable<number>) => [...xs].reduce((n, x) => n + x, 0);

/** Puts `amount` on the items in proportion to their room; returns what didn't fit. */
function spread<T>(
  amount: number,
  items: T[],
  room: (x: T) => number,
  put: (x: T, n: number) => void,
): number {
  const space = sum(items.map(room));
  if (amount <= EPS || space <= EPS) return Math.max(0, amount);
  const k = Math.min(1, amount / space);
  for (const x of items) put(x, room(x) * k);
  return Math.max(0, amount - space);
}

const loseOn = (amount: number, cells: Cell[]) =>
  spread(
    amount,
    cells,
    (c) => c.available - c.lost,
    (c, n) => {
      c.lost += n;
    },
  );

function labelCells(e: MarkEntry, topics: PaperTopics | null): Cell[][] | null {
  const labels = topics && e.source === 'past_paper' && questionTopics(e.paperId, e.series);
  if (!labels) return null;
  const cells = labels.map((q) =>
    q.map((t) => ({
      topicId: topics.idByName.get(t.topic.toLowerCase()) ?? null,
      available: t.marks,
      lost: 0,
    })),
  );
  // The student's own topic list doesn't match the labels: treat the paper as unlabelled.
  return cells.flat().every((c) => c.topicId && topics.typical.has(c.topicId)) ? cells : null;
}

/** Marks per topic for the questions nobody put a topic on. Adds up to `amount`. */
function restByShare(
  amount: number,
  placed: Map<string, number>,
  topics: PaperTopics,
  paperMarks: number,
): Map<string, number> {
  const left = [...topics.typical].map(
    ([id, n]) =>
      [id, Math.max(0, (n * paperMarks) / total(topics) - (placed.get(id) ?? 0))] as const,
  );
  const use = sum(left.map((x) => x[1])) > EPS ? left : [...topics.typical];
  const all = sum(use.map((x) => x[1]));
  return new Map(use.filter((x) => x[1] > 0).map(([id, n]) => [id, (amount * n) / all]));
}

const total = (t: PaperTopics) => sum(t.typical.values()) || 1;

/** `seen`: what questions of this paper were worth in earlier logs. */
function shapeOf(
  e: MarkEntry,
  qs: readonly number[],
  topics: PaperTopics | null,
  seen?: ReadonlyMap<number, number>,
): Shape {
  const rows = e.kind === 'paper' ? e.lostQuestions.filter((r) => r.lost > 0) : [];
  const rowsOn = (q: number) => rows.filter((r) => numberOf(r.q) === q);
  const marksOf = known(e);

  // What each question was worth; always adds up to the marks the student typed.
  const worth = new Map<number, number>();
  for (const q of qs) {
    const said = sum(rowsOn(q).map((r) => Math.max(r.outOf ?? 0, r.lost)));
    const n = marksOf?.[q - 1] ?? seen?.get(q) ?? said;
    if (n > 0) worth.set(q, n);
  }
  const open = qs.filter((q) => !worth.has(q));
  const left = Math.max(0, e.available - sum(worth.values()));
  for (const q of open) worth.set(q, left / open.length);
  const scale = e.available / (sum(worth.values()) || 1);

  const labels = labelCells(e, topics);
  const cells = new Map<number, Cell[]>();
  const wantsShare: number[] = [];
  for (const q of qs) {
    const size = worth.get(q)! * scale;
    const label = labels?.[q - 1];
    const mine = rowsOn(q).filter((r) => r.topicId && topics?.typical.has(r.topicId));
    if (label) {
      const k = size / sum(label.map((c) => c.available));
      cells.set(
        q,
        label.map((c) => ({ ...c, available: c.available * k })),
      );
    } else if (mine.length > 0) {
      const all = sum(mine.map((r) => r.lost));
      cells.set(
        q,
        mine.map((r) => ({ topicId: r.topicId!, available: (size * r.lost) / all, lost: 0 })),
      );
    } else if (topics && topics.typical.size > 0) wantsShare.push(q);
    else cells.set(q, [{ topicId: null, available: size, lost: 0 }]);
  }

  if (topics && wantsShare.length > 0) {
    const amount = sum(wantsShare.map((q) => worth.get(q)! * scale));
    const placed = new Map<string, number>();
    for (const c of [...cells.values()].flat())
      if (c.topicId) placed.set(c.topicId, (placed.get(c.topicId) ?? 0) + c.available);
    // A quick log: a tapped topic gets what it is usually worth, and never less than was dropped.
    const tapped = new Map(
      e.topicTags
        .filter((t) => topics.typical.has(t.topicId))
        .map((t) => [t.topicId, Math.max(t.lost, topics.typical.get(t.topicId)!)]),
    );
    const k = Math.min(1, amount / (sum(tapped.values()) || 1));
    const share = new Map([...tapped].map(([id, n]) => [id, n * k]));
    const rest = amount - sum(share.values());
    if (rest > EPS) {
      const others = {
        ...topics,
        typical: new Map([...topics.typical].filter(([id]) => !tapped.has(id))),
      };
      const from = others.typical.size > 0 ? others : topics;
      const paperMarks = e.kind === 'paper' ? e.available : total(topics);
      for (const [id, n] of restByShare(rest, placed, from, paperMarks))
        share.set(id, (share.get(id) ?? 0) + n);
    }
    for (const q of wantsShare) {
      const part = (worth.get(q)! * scale) / (amount || 1);
      cells.set(
        q,
        [...share].map(([topicId, n]) => ({ topicId, available: n * part, lost: 0 })),
      );
    }
  }

  // Where the dropped marks went: first what the student said, then the rest evenly.
  const everything = [...cells.values()].flat();
  const dropped = Math.max(0, e.available - e.earned);
  const said =
    e.kind === 'paper'
      ? rows.map((r) => {
          const on = cells.get(numberOf(r.q)) ?? [];
          return { lost: r.lost, on: [on.filter((c) => c.topicId === r.topicId), on] };
        })
      : e.topicTags.map((t) => ({
          lost: t.lost,
          on: [everything.filter((c) => c.topicId === t.topicId)],
        }));
  const claimed = sum(said.map((s) => s.lost));
  const fit = claimed > dropped ? dropped / claimed : 1;
  let unplaced = Math.max(0, dropped - claimed);
  for (const s of said) {
    let amount = s.lost * fit;
    for (const on of s.on) amount = loseOn(amount, on);
    unplaced += amount;
  }
  loseOn(unplaced, everything);
  return { questions: cells, unplaced, labelled: !!labels };
}

/**
 * What a log says for certain about its topics, when its questions are labelled. Null when they
 * aren't. While some dropped marks aren't placed, only the topics that were tapped count.
 */
export function labelledSlices(
  e: MarkEntry,
  topics: PaperTopics,
  skip: ReadonlySet<number> = new Set(),
): { topicId: string; earned: number; available: number; tagged: boolean }[] | null {
  const qs = questionsOf(e);
  if (!qs || !labelCells(e, topics)) return null;
  const { questions, unplaced } = shapeOf(e, qs, topics);
  const rowQs = new Set(e.kind === 'paper' ? e.lostQuestions.map((r) => numberOf(r.q)) : []);
  const tapped = new Set(e.topicTags.map((t) => t.topicId));
  const sure = unplaced < 0.5;
  // With marks unplaced, what a tapped topic dropped is only what the student put on it.
  const own = new Map(e.topicTags.map((t) => [t.topicId, t.lost]));
  const out = new Map<string, { earned: number; available: number; tagged: boolean }>();
  for (const [q, cells] of questions) {
    if (skip.has(q)) continue;
    for (const c of cells) {
      const id = c.topicId!;
      const tagged = tapped.has(id) || rowQs.has(q);
      if (!sure && !tagged) continue;
      const cur = out.get(id) ?? { earned: 0, available: 0, tagged: false };
      cur.available += c.available;
      cur.earned += c.available - c.lost;
      cur.tagged ||= tagged;
      out.set(id, cur);
    }
  }
  if (!sure && e.kind === 'quick' && skip.size === 0) {
    for (const [id, s] of out) s.earned = Math.max(0, s.available - (own.get(id) ?? 0));
  }
  return [...out].map(([topicId, s]) => ({ topicId, ...s }));
}

// ─── The ledger ────────────────────────────────────────────────────────────────

const byTime = (a: MarkEntry, b: MarkEntry) => a.ts - b.ts || a.createdAt - b.createdAt;
const got = (c: LedgerCell) => c.earned + c.won;
const room = (c: LedgerCell) => c.available - got(c);
const winBack = (amount: number, cells: LedgerCell[]) =>
  spread(amount, cells, room, (c, n) => {
    c.won += n;
  });

export function buildLedger(
  entries: MarkEntry[],
  redoItems: RedoItem[],
  topics: PaperTopics | null = null,
): Ledger {
  const sheets = new Map<string, Map<number, LedgerCell[]>>();
  const gains: MarkGain[] = [];
  const mine = new Map(entries.map((e) => [e.id, e]));

  const placeOf = (e: MarkEntry) => {
    const key = sittingKey(e);
    const qs = questionsOf(e);
    // Can't be matched with another log: a sheet of its own.
    return key && qs ? { key, qs } : { key: `#${e.id}`, qs: qs ?? [0] };
  };

  const log = (e: MarkEntry) => {
    const { key, qs } = placeOf(e);
    const sheet = sheets.get(key) ?? new Map<number, LedgerCell[]>();
    sheets.set(key, sheet);
    const seen = new Map([...sheet].map(([q, cells]) => [q, sum(cells.map((c) => c.available))]));
    const { questions } = shapeOf(e, qs, topics, seen);
    let banked = 0;
    let before = 0;
    let after = 0;
    const better: { cells: LedgerCell[]; by: number }[] = [];
    for (const [q, cells] of questions) {
      const old = sheet.get(q);
      const size = sum(cells.map((c) => c.available));
      const lost = sum(cells.map((c) => c.lost));
      if (!old) {
        sheet.set(
          q,
          cells.map((c) => ({
            topicId: c.topicId,
            available: c.available,
            earned: c.available - c.lost,
            won: 0,
            ts: e.ts,
          })),
        );
        banked += size - lost;
        continue;
      }
      const cur = sum(old.map(got));
      const now = size > 0 ? (seen.get(q)! * (size - lost)) / size : cur;
      before += cur;
      after += now;
      better.push({ cells: old, by: Math.max(0, now - cur) });
    }
    // Only the extra marks of the whole second go count, never the good questions alone.
    const wonBack = Math.max(0, Math.round(after - before));
    spread(
      wonBack,
      better,
      (b) => b.by,
      (b, n) => void winBack(n, b.cells),
    );
    gains.push({ ts: e.ts, banked: Math.round(banked), wonBack, entryId: e.id });
  };

  const clear = (item: RedoItem, ts: number) => {
    const e = mine.get(item.entryId);
    if (!e) {
      gains.push({ ts, banked: 0, wonBack: item.lostAtLog, entryId: item.entryId });
      return;
    }
    const { key, qs } = placeOf(e);
    const sheet = sheets.get(key);
    const row = item.lostQuestionId
      ? e.lostQuestions.find((r) => r.id === item.lostQuestionId)
      : undefined;
    const on = (row && sheet?.get(numberOf(row.q))) || [];
    const rest = qs.flatMap((q) => sheet?.get(q) ?? []);
    const left = winBack(winBack(item.lostAtLog, on), rest);
    gains.push({
      ts,
      banked: 0,
      wonBack: Math.round(item.lostAtLog - left),
      entryId: item.entryId,
    });
  };

  const logs = [...entries].sort(byTime);
  const cleared = redoItems
    .flatMap((i) => {
      const ts = clearedAt(i);
      return ts == null ? [] : [{ i, ts }];
    })
    .sort((a, b) => a.ts - b.ts);
  const order = new Map(logs.map((e, n) => [e.id, n]));
  let next = 0;
  for (const { i, ts } of cleared) {
    const own = order.get(i.entryId) ?? -1;
    while (
      next < logs.length &&
      // Its own log always comes first, even if the clock was changed in between.
      (logs[next].ts <= ts || own >= next)
    ) {
      log(logs[next++]);
    }
    clear(i, ts);
  }
  while (next < logs.length) log(logs[next++]);

  return { cells: [...sheets.values()].flatMap((s) => [...s.values()].flat()), gains };
}

/** Per log: the questions an earlier log of the same paper already had. */
export function seenBefore(entries: MarkEntry[]): Map<string, Set<number>> {
  const sheets = new Map<string, Set<number>>();
  const out = new Map<string, Set<number>>();
  for (const e of [...entries].sort(byTime)) {
    const key = sittingKey(e);
    const qs = questionsOf(e);
    if (!key || !qs) continue;
    const sheet = sheets.get(key) ?? new Set<number>();
    sheets.set(key, sheet);
    const seen = qs.filter((q) => sheet.has(q));
    if (seen.length > 0) out.set(e.id, new Set(seen));
    qs.forEach((q) => sheet.add(q));
  }
  return out;
}

/**
 * Open redo items a later log has taken over: it covers the same questions, and says itself what
 * was dropped on them. Deleting that log brings them back, because nothing is changed on disk.
 */
export function takenOver(entries: MarkEntry[], redoItems: RedoItem[]): Set<string> {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const out = new Set<string>();
  for (const item of redoItems) {
    const from = item.status === 'open' ? byId.get(item.entryId) : undefined;
    const key = from && sittingKey(from);
    const row = item.lostQuestionId
      ? from?.lostQuestions.find((r) => r.id === item.lostQuestionId)
      : undefined;
    const qs = from && (row ? [numberOf(row.q)] : questionsOf(from));
    if (!from || !key || !qs) continue;
    const later = entries.some((e) => {
      if (e.id === from.id || byTime(e, from) <= 0 || sittingKey(e) !== key) return false;
      const covers = questionsOf(e);
      if (!covers || !qs.every((q) => covers.includes(q))) return false;
      if (e.kind === 'quick') return true;
      const rows = e.lostQuestions.filter((r) => r.lost > 0);
      const allPlaced = sum(rows.map((r) => r.lost)) >= e.available - e.earned;
      return allPlaced || qs.every((q) => rows.some((r) => numberOf(r.q) === q));
    });
    if (later) out.add(item.id);
  }
  return out;
}

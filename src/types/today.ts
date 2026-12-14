/** Today list (2.0 beta, ux.md §4). Items are data only; the UI owns the copy. */

type TodayItemBase = {
  /** Stable for the same action on the same day, e.g. "drill:<paperKey>:<topicId>". */
  id: string;
  subjectId: string;
  paperId: string;
  /** Estimated minutes (whole number). 0 for 'review'. */
  minutes: number;
};

export type TodayRedoItem = TodayItemBase & { type: 'redo'; redoItemId: string };
export type TodayDrillItem = TodayItemBase & { type: 'drill'; topicId: string };
/** `series` absent = no series left to suggest (don't show one). */
export type TodayTimedItem = TodayItemBase & { type: 'timed'; series?: string };
export type TodayFindLevelItem = TodayItemBase & {
  type: 'find_level';
  series?: string;
  /** True = "Half of it". `upToQuestion` absent = "the first half" (question count unknown). */
  half: boolean;
  upToQuestion?: number;
};
export type TodayTimingItem = TodayItemBase & { type: 'timing'; series?: string };
/** Day before an exam only: "Look over your redo list for {short}". Nothing to log. */
export type TodayReviewItem = TodayItemBase & { type: 'review' };

export type TodayItem =
  | TodayRedoItem
  | TodayDrillItem
  | TodayTimedItem
  | TodayFindLevelItem
  | TodayTimingItem
  | TodayReviewItem;

export type TodayItemType = TodayItem['type'];

export type TodayPlan = {
  /** 'YYYY-MM-DD' */
  date: string;
  /** rest = not a study day · light = day before an exam · study = normal day (may be empty). */
  kind: 'rest' | 'light' | 'study';
  budgetMinutes: number;
  /** Sum of the items' minutes; over the budget only for a timed paper (with its redos) or a lone first item. */
  totalMinutes: number;
  items: TodayItem[];
  /** paperKeys with an exam tomorrow (kind 'light'). */
  lightFor: string[];
  /** No upcoming date, but papers still to be dated: show "Add your exam dates…". Every exam
   *  already sat → false with no items. */
  noDates: boolean;
};

export type MinutesPerDay = 30 | 45 | 60 | 90;

/** NE_TODAY_V1: the list as it was made, so it stays put while the student works through it. */
export type TodaySnapshot = {
  plan: TodayPlan;
  builtAt: number;
  /** Settings the list was built from (minutes, study days, dates, papers, subjects). */
  inputsKey: string;
  /** Items finished before a same-day rebuild. */
  doneIds: string[];
  /** Topics on the previous day's list (no repeats two days running). */
  yesterdayTopicIds: string[];
  /** A timed paper was put off or left undone: none is offered before this day ('YYYY-MM-DD'). */
  timedFrom?: string;
};

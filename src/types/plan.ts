export type PlanSession = {
  id: string;
  date: string; // YYYY-MM-DD (local)
  subjectId: string;
  topicId: string;
  title: string; // e.g., "Physics — Kinematics"
  status: 'PLANNED' | 'DONE';
  createdAt: number;
  updatedAt: number;
};

export type TopicOrder = 'subjects-first' | 'round-robin';

export type PlanConfig = {
  durationDays: 30 | 60 | 90;
  subjectIds: string[];
  topicsPerDay: 1 | 2 | 3 | 4;
  topicOrder: TopicOrder;
  /** Mon=0 … Sun=6 */
  studyDays: number[];
  /** 2.0 beta: minutes per study day for Today. Absent → 45; read it with minutesPerDayOf(). */
  minutesPerDay?: 30 | 45 | 60 | 90;
};

export type WeeklyPlan = {
  id: string;
  planStart: string; // YYYY-MM-DD — today when generated
  weekStart: string; // kept for calendar compat, equals planStart
  durationDays: number;
  subjectIds: string[];
  topicsPerDay: number;
  topicOrder: TopicOrder;
  sessionsPerDay: number; // mirrors topicsPerDay, kept for compat
  sessions: PlanSession[];
  /**
   * 2.0+. 'manual' plans (Plus) are never regenerated. Missing on older plans: treat
   * topicsPerDay === 0 as manual (that is how ≤1.7 saved them).
   */
  mode?: 'auto' | 'manual';
  /** YYYY-MM-DD of the last rolling regeneration (auto plans only). */
  rolledOn?: string;
  createdAt: number;
  updatedAt: number;
};

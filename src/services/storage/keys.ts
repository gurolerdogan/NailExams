export const STORAGE_KEYS = {
  profileV1: 'NE_PROFILE_V1',
  subjectsV1: 'NE_SUBJECTS_V1',
  topicsV1: 'NE_TOPICS_V1',
  onboardingDone: 'NE_ONBOARDING_DONE',
  storageVersion: 'NE_STORAGE_VERSION',
  logsV1: 'NE_LOGS_V1',
  attemptsV1: 'NE_ATTEMPTS_V1',
  planV1: 'NE_PLAN_V1',
  planSettingsV1: 'NE_PLAN_SETTINGS_V1',
  notifSettingsV1: 'NE_NOTIF_SETTINGS_V1',
  reminderStateV1: 'NE_REMINDER_STATE_V1',
  reviewPrompted: 'NE_REVIEW_PROMPTED',
  weeklyGoalV1: 'NE_WEEKLY_GOAL_V1',
  badgesSeenV1: 'NE_BADGES_SEEN_V1',
  progressShared: 'NE_PROGRESS_SHARED',
  blurtsV1: 'NE_BLURTS_V1',
  marksV1: 'NE_MARKS_V1',
  redoV1: 'NE_REDO_V1',
  todayV1: 'NE_TODAY_V1',
  /** Build 9–10 "Ready now runs on marks" card. No longer read or written; kept so wipes clear it. */
  marksCardSeenV1: 'NE_MARKS_CARD_SEEN_V1',
  /** Build 11–16: the "62% = …" line was dismissed. No longer read; kept so wipes clear it. */
  percentNoteSeenV1: 'NE_PERCENT_NOTE_SEEN_V1',
  /** Build 17: Ready's one-time line about its %: 'new' | 'changed' | 'done'. */
  readyNoteV2: 'NE_READY_NOTE_V2',
  runningPaperV1: 'NE_RUNNING_PAPER_V1',
} as const;

export const CURRENT_STORAGE_VERSION = 1;

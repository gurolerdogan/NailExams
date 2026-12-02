/** How much of the topic the student's blurt covered, judged against their own notes. */
export type SelfMark = 'most' | 'some' | 'not_much';

export type Confidence = 1 | 2 | 3 | 4 | 5;

/**
 * One "Prove it" blurt. Stored on-device only under NE_BLURTS_V1 (never on PracticeAttempt,
 * never sent to logEvent/PostHog). Photos live in documentDirectory/blurts/<uid>/.
 */
export type Blurt = {
  id: string;
  topicId: string;
  subjectId: string;
  /** The PracticeAttempt this blurt belongs to. */
  attemptId: string;
  ts: number;
  /** Typed blurt (may be empty when a photo was taken). */
  text?: string;
  /**
   * File NAME only (e.g. "<id>.jpg"), resolved against documentDirectory/blurts/<uid>/ at
   * runtime. Never an absolute path: the iOS container path changes across updates/restores.
   */
  photoFile?: string;
  selfMark: SelfMark;
  /** Confidence the student felt before blurting. */
  felt: Confidence;
  /** Confidence actually saved (suggested, or the student's override). */
  saved: Confidence;
};

export type CheckinMethod = 'tap' | 'typed' | 'photo';

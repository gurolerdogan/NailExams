import { Alert } from 'react-native';

import { RUNNING_PAPER_COPY as COPY } from '../constants/sessionCopy';
import { paperLabel } from '../constants/todayCopy';
import { getPapers } from '../data/paperMap';
import { cancelPaperAlarm } from '../services/notifications/paperAlarm';
import { loadSubjects } from '../services/storage/nailexamsStorage';
import { clearRunningPaper, loadRunningPaper } from '../services/storage/runningPaperStorage';
import { openLogMarks } from './marksLauncher';
import { navigationRef } from './navigationRef';

/**
 * Once per app start: a timed paper was open when the app was closed. Offer to carry on with what's
 * left (its clock kept going, unless it was paused), or to log it.
 */
export async function offerRunningPaper(): Promise<void> {
  const running = await loadRunningPaper().catch(() => null);
  if (!running) return;
  const { endsAt, pausedLeft, ...paper } = running;
  const subject = (await loadSubjects()).find((s) => s.id === paper.subjectId);
  if (!subject) return clearRunningPaper();

  const row = getPapers(subject.name, subject.examLevel).find((p) => p.id === paper.paperId);
  const name = row ? paperLabel({ subjectName: subject.name, paper: row }) : COPY.aPaper;
  const forget = () => {
    void clearRunningPaper();
    void cancelPaperAlarm();
  };
  const logIt = {
    text: COPY.logIt,
    onPress: () => {
      forget();
      const { minutes, ...rest } = paper;
      openLogMarks({
        ...rest,
        entryPoint: 'today',
        ...(minutes ? { kind: 'quick' } : { kind: 'paper', timed: true }),
      });
    },
  };
  const paused = pausedLeft != null;
  const left = paused ? pausedLeft * 1000 : endsAt - Date.now();
  if (left <= 0) {
    Alert.alert(COPY.overTitle(name), COPY.overBody, [
      { text: COPY.notNow, style: 'cancel', onPress: forget },
      logIt,
    ]);
    return;
  }
  Alert.alert(
    paused ? COPY.pausedTitle(name) : COPY.title(name),
    COPY.body(Math.ceil(left / 60000)),
    [
      {
        text: COPY.carryOn,
        onPress: () =>
          navigationRef.navigate('Practice', {
            screen: 'Session',
            initial: false,
            params: {
              mode: 'timed',
              ...paper,
              endsAt: paused ? Date.now() + left : endsAt,
              returnTo: 'Plan',
            },
          }),
      },
      logIt,
      { text: COPY.stop, style: 'cancel', onPress: forget },
    ],
  );
}

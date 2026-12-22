import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  AppState,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import { Ionicons } from '@expo/vector-icons';

import Glow from '../components/ui/Glow';
import { Text, TextInput } from '../components/ui/Text';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { Topic } from '../types/models';
import { loadTopics, saveTopics } from '../services/storage/nailexamsStorage';
import { appendAttempt, loadAttempts } from '../services/storage/practiceStorage';
import type { PracticeAttempt } from '../types/practice';
import { uuid } from '../utils/id';
import { now } from '../utils/time';
import { logEvent } from '../services/logging/logEvent';
import { getPaperPdfs, getPastPaperLink } from '../data/pastPaperLinks';
import { maybePromptOnNailedIt } from '../utils/reviewPrompt';
import { getActiveFastLaneIds } from '../utils/fastLane';
import { computeWeeklyRhythm, rhythmPopupCopy } from '../utils/rhythm';
import { loadPlan, loadPlanConfig } from '../services/storage/planStorage';
import { getEstimatedMinutes } from '../utils/catalog';
import { getTipForSession } from '../notifications/revisionTips';
import { checkForNewBadges, markBadgesSeen } from '../services/badges/badgeService';
import { BADGE_BY_ID, type BadgeId } from '../types/badges';
import TopicNailedCard from '../components/share/TopicNailedCard';
import SubjectClearedCard from '../components/share/SubjectClearedCard';
import BadgeUnlockCard from '../components/share/BadgeUnlockCard';
import { shareCardImage } from '../components/share/shareCard';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { PracticeStackParamList } from '../navigation/PracticeNavigator';
import { openLogMarks } from '../navigation/marksLauncher';
import {
  armPaperAlarm,
  canAlertAtPaperEnd,
  cancelPaperAlarm,
} from '../services/notifications/paperAlarm';
import { BETA_ALL_FREE } from '../constants/beta';
import { SESSION_COPY as COPY, durationLabel } from '../constants/sessionCopy';
import { getPapers, paperShortLabel, WHOLE_SUBJECT_PAPER } from '../data/paperMap';
import { DEFAULT_PAPER_MINUTES } from '../utils/buildToday';
import { seriesLabel } from '../utils/series';
import TimedPaperSheet from '../components/marks/TimedPaperSheet';
import { SOURCE_LABEL, TIMED_PICK_COPY } from '../constants/marksCopy';
import { subjectDisplayName } from '../utils/subjectDisplay';
import type { Theme } from '../themes';
import type { Blurt, CheckinMethod, Confidence, SelfMark } from '../types/blurt';
import { useBlurtEnabled } from '../services/analytics/featureFlags';
import { buildCheckinPayload } from '../services/blurt/checkinEvent';
import { recordBlurt, checkinMethodFor } from '../services/blurt/blurtService';
import { pickBlurtPhoto, discardTempPhoto, type PickSource } from '../services/blurt/blurtPhoto';
import { photoUri } from '../services/blurt/blurtFiles';
import { loadBlurts, latestBlurtByTopic } from '../services/storage/blurtStorage';
import { clearRunningPaper, saveRunningPaper } from '../services/storage/runningPaperStorage';
import {
  computeReveal,
  revealCopy,
  compareToLastTime,
  lastTimeCopy,
  suggestedHelperCopy,
  type Reveal,
} from '../utils/selfMark';

/** Shared iOS keyboard accessory (Done bar) for the blurt-phase text inputs. */
const CONF_BAR_COLORS = ['#E24B4A', '#EF9F27', '#FAC775', '#97C459', '#1D9E75'];

// Height of each digit row in the rolling-column timer display.
// Must match the lineHeight set on digit Text elements.
const DIGIT_H = 66;

type SessionRoute = RouteProp<PracticeStackParamList, 'Session'>;
type SessionNav = NativeStackNavigationProp<PracticeStackParamList, 'Session'>;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    frame: { flex: 1 },
    content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 40 },

    sessionTile: { marginBottom: 22, gap: 3 },
    sessionTileTag: { fontSize: 14, fontWeight: '700' as const, color: theme.colors.accent },
    sessionTileSubject: {
      fontSize: 15,
      lineHeight: 20,
      color: theme.colors.textSecondary,
      fontWeight: '500' as const,
    },
    sessionTileTopic: {
      fontSize: 26,
      lineHeight: 32,
      letterSpacing: -0.5,
      color: theme.colors.textPrimary,
      fontWeight: '800' as const,
    },
    sessionTileProgressRow: {
      marginTop: 16,
      width: '100%' as const,
      gap: 5,
    },
    sessionTileTrack: {
      height: 5,
      backgroundColor: 'rgba(255,255,255,0.18)',
      borderRadius: 3,
      overflow: 'hidden' as const,
    },
    sessionTileFill: {
      height: '100%' as const,
      backgroundColor: 'rgba(255,255,255,0.75)',
      borderRadius: 3,
    },
    sessionTileProgressLabel: {
      fontSize: 10,
      color: 'rgba(255,255,255,0.4)',
      textAlign: 'right' as const,
    },

    lastCheckin: {
      fontSize: 11,
      color: theme.colors.textMuted,
      marginBottom: 18,
      fontStyle: 'italic',
    },
    label: { fontSize: 15, fontWeight: '600', color: theme.colors.textSecondary, marginBottom: 8 },
    timedBody: { fontSize: 16, lineHeight: 23, color: theme.colors.textPrimary, marginBottom: 18 },

    intentionInput: {
      borderWidth: 0.5,
      borderColor: theme.colors.inputBorder,
      borderRadius: theme.radii.input,
      padding: 12,
      fontSize: 16,
      color: theme.colors.inputText,
      backgroundColor: theme.colors.inputBg,
      marginBottom: 12,
      minHeight: 90,
      textAlignVertical: 'top',
    },

    startBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      paddingVertical: 16,
      alignItems: 'center',
    },
    startBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 16, fontWeight: '700' },

    skipBtn: {
      marginTop: 10,
      borderRadius: 14,
      paddingVertical: 13,
      alignItems: 'center',
      backgroundColor: '#E1F5EE',
    },
    skipBtnText: { fontSize: 14, fontWeight: '600', color: '#085041' },

    intentionDisplay: {
      fontSize: 11,
      color: theme.colors.textMuted,
      marginBottom: 10,
      fontStyle: 'italic',
    },

    timerBlock: {
      backgroundColor: 'rgba(255,255,255,0.7)',
      borderRadius: 28,
      paddingVertical: 24,
      marginBottom: 14,
      alignItems: 'center',
      gap: 18,
    },
    timerDigits: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
    timerNumber: {
      fontFamily: theme.fonts.heading,
      fontVariant: ['tabular-nums'],
      fontSize: 58,
      lineHeight: DIGIT_H,
      fontWeight: '800',
      textAlign: 'center',
      color: theme.colors.textPrimary,
    },
    timerStatus: {
      fontSize: 15,
      fontWeight: '500',
      textAlign: 'center',
      color: theme.colors.textSecondary,
    },
    timerPauseBtn: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.colors.buttonPrimaryBg,
      alignItems: 'center',
      justifyContent: 'center',
    },

    tipBlock: {
      backgroundColor: '#FDF3DE',
      borderRadius: 18,
      padding: 14,
      marginBottom: 14,
      flexDirection: 'row',
      gap: 10,
    },
    tipText: { fontSize: 14, color: theme.colors.textPrimary, lineHeight: 20, flex: 1 },

    bgHint: {
      fontSize: 13,
      lineHeight: 18,
      color: theme.colors.textSecondary,
      textAlign: 'center',
      marginBottom: 8,
    },

    noAlert: { alignItems: 'center', gap: 6, marginBottom: 12 },
    noAlertText: {
      fontSize: 14,
      lineHeight: 19,
      color: theme.colors.textSecondary,
      textAlign: 'center',
    },

    finishLink: { alignItems: 'center', paddingVertical: 11 },
    finishLinkText: {
      fontSize: 14,
      color: theme.colors.textSecondary,
      textDecorationLine: 'underline',
    },

    confSelector: { flexDirection: 'row', gap: 8, marginBottom: 18 },
    confBtn: {
      flex: 1,
      height: 54,
      borderRadius: 18,
      borderWidth: 2,
      borderColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.pillSwitcherBg,
    },
    confBtnText: { fontSize: 19, fontWeight: '700', color: theme.colors.textPrimary },

    noteInput: {
      borderWidth: 0.5,
      borderColor: theme.colors.inputBorder,
      borderRadius: theme.radii.input,
      padding: 10,
      fontSize: 16,
      color: theme.colors.inputText,
      minHeight: 70,
      textAlignVertical: 'top',
      backgroundColor: theme.colors.inputBg,
      marginBottom: 14,
    },

    pastPaperLink: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      marginBottom: 8,
    },
    pastPaperLinkText: { fontSize: 15, color: theme.colors.accent, fontWeight: '600' },

    saveBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      paddingVertical: 16,
      alignItems: 'center',
    },
    saveBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 16, fontWeight: '700' },
    saveHint: {
      textAlign: 'center',
      fontSize: 13,
      color: theme.colors.textSecondary,
      marginTop: 8,
    },

    exitBtn: {
      marginTop: 10,
      borderRadius: theme.radii.button,
      paddingVertical: 15,
      alignItems: 'center' as const,
      backgroundColor: theme.colors.pillSwitcherBg,
    },
    exitBtnText: { fontSize: 16, fontWeight: '700' as const, color: theme.colors.textPrimary },

    // ── Prove it (blurt) ──
    proveHint: {
      textAlign: 'center',
      fontSize: 13,
      lineHeight: 18,
      color: theme.colors.textSecondary,
      marginTop: 8,
      marginBottom: 2,
    },
    tapPathBtn: { alignItems: 'center', paddingVertical: 12, marginTop: 6 },
    tapPathBtnText: {
      fontSize: 14,
      color: theme.colors.textSecondary,
      fontWeight: '600',
      textDecorationLine: 'underline',
    },
    stepTitle: {
      fontSize: 21,
      lineHeight: 27,
      fontWeight: '800',
      color: theme.colors.textPrimary,
      marginBottom: 6,
    },
    stepSub: { fontSize: 15, color: theme.colors.textSecondary, lineHeight: 21, marginBottom: 16 },
    blurtInput: {
      borderWidth: 0.5,
      borderColor: theme.colors.inputBorder,
      borderRadius: theme.radii.input,
      padding: 12,
      fontSize: 16,
      color: theme.colors.inputText,
      backgroundColor: theme.colors.inputBg,
      marginBottom: 12,
      minHeight: 170,
      maxHeight: 260, // long blurts scroll inside the box so the CTA stays close
      textAlignVertical: 'top',
    },
    // While typing, the box shrinks so more of the page stays visible above the keyboard.
    blurtInputTyping: { minHeight: 110, maxHeight: 140 },
    keyboardBar: {
      position: 'absolute',
      left: 0,
      right: 0,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: theme.colors.inputBg,
      borderTopWidth: 0.5,
      borderTopColor: theme.colors.inputBorder,
    },
    keyboardBarDone: {
      fontSize: 16,
      fontWeight: '600',
      color: theme.colors.buttonPrimaryBg,
    },
    photoRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
    photoBtn: {
      flex: 1,
      borderRadius: 18,
      paddingVertical: 14,
      alignItems: 'center',
      backgroundColor: theme.colors.pillSwitcherBg,
    },
    photoBtnText: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },
    photoPreview: {
      width: '100%',
      height: 220,
      borderRadius: 12,
      marginBottom: 8,
      backgroundColor: '#00000010',
    },
    photoActions: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginBottom: 14 },
    photoActionText: { fontSize: 14, color: theme.colors.accent, fontWeight: '600' },
    markBtn: {
      borderRadius: 18,
      paddingVertical: 18,
      alignItems: 'center',
      marginBottom: 10,
      backgroundColor: theme.colors.pillSwitcherBg,
    },
    markBtnText: { fontSize: 17, fontWeight: '700', color: theme.colors.textPrimary },
    revealCard: {
      backgroundColor: theme.colors.profileCardBg,
      borderRadius: 24,
      padding: 20,
      marginBottom: 18,
      gap: 6,
    },
    revealTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', lineHeight: 26 },
    revealSub: { fontSize: 15, color: 'rgba(255,255,255,0.8)', lineHeight: 21 },
    revealLastTime: { fontSize: 14, color: '#FAC775', fontWeight: '600', marginTop: 4 },
    revealPills: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
    revealPillCol: { alignItems: 'center', gap: 4 },
    revealPill: {
      minWidth: 44,
      borderRadius: 22,
      paddingVertical: 8,
      paddingHorizontal: 14,
      alignItems: 'center',
    },
    revealPillNum: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
    revealPillLabel: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.8)' },
    revealArrow: { fontSize: 18, color: 'rgba(255,255,255,0.75)', marginBottom: 16 },
    suggestHelper: {
      fontSize: 14,
      lineHeight: 19,
      color: theme.colors.textSecondary,
      marginTop: -6,
      marginBottom: 14,
    },
    noteToggle: { paddingVertical: 8, marginBottom: 6 },
    noteToggleText: { fontSize: 15, fontWeight: '600', color: theme.colors.accent },
    compareRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
    compareCol: { flex: 1, borderRadius: 18, padding: 12, backgroundColor: theme.colors.cardBg },
    compareLabel: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.colors.textSecondary,
      marginBottom: 6,
    },
    compareImg: { width: '100%', height: 110, borderRadius: 8, backgroundColor: '#00000010' },
    compareText: { fontSize: 13, color: theme.colors.textSecondary, lineHeight: 18 },
  });
}

export default function SessionScreen() {
  const { subjects } = useAuth();
  const { theme } = useTheme();
  const navigation = useNavigation<SessionNav>();
  const route = useRoute<SessionRoute>();

  const { subjectId, returnTo } = route.params;
  /** Timed paper: countdown only, no topic, no check-in; ends in the log sheet. */
  const timed = route.params.mode === 'timed' ? route.params : null;
  const topicId = route.params.mode === 'timed' ? null : route.params.topicId;
  const mode = route.params.mode ?? 'blurt';
  /** What this screen is about; a change resets everything below. */
  const sessionKey = timed ? `${subjectId}:${timed.paperId}:${timed.minutes ?? ''}` : topicId;

  const styles = useMemo(() => createStyles(theme), [theme]);

  const subject = useMemo(
    () => subjects.find((s) => s.id === subjectId) ?? null,
    [subjects, subjectId],
  );

  const [topic, setTopic] = useState<Topic | null>(null);
  const [allTopics, setAllTopics] = useState<Topic[]>([]);
  const [fastLaneIds, setFastLaneIds] = useState<Set<string>>(new Set());

  const [confidence, setConfidence] = useState<1 | 2 | 3 | 4 | 5 | null>(null);
  const [note, setNote] = useState('');
  // Blurt path: the free note field stays available, collapsed under the blurt (founder decision 2.0).
  const [noteOpen, setNoteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pickingPaper, setPickingPaper] = useState(false);
  // 'checkin' = rate (1–5). 'blurt' → 'mark' → 'reveal' is the "Prove it" path (2.0); the
  // one-tap save stays available from 'checkin' and 'blurt'. No second countdown: the blurt
  // phases never touch the timer below. 'idle' and 'finished' belong to timed papers only: nothing
  // ever starts a countdown by itself.
  const [phase, setPhase] = useState<
    'idle' | 'running' | 'paused' | 'finished' | 'checkin' | 'blurt' | 'mark' | 'reveal'
  >(timed ? 'idle' : 'checkin');
  /** Where the countdown leads: a paper is then marked and logged, a topic is rated or blurted. */
  const afterTimer: 'finished' | 'checkin' = timed ? 'finished' : 'checkin';

  const blurtEnabled = useBlurtEnabled();
  /** The blurt page is offered on the rating step ("Rate how it feels" only rates). */
  const offerBlurt = blurtEnabled && mode !== 'rate';
  const [blurtText, setBlurtText] = useState('');
  // Blurt inputs are multiline (Return = newline). A bar pinned to the top edge of the keyboard
  // closes it. InputAccessoryView doesn't render on RN 0.81 / Fabric (QA 2.0 Session C), and an
  // in-scroll button ended up under the keyboard (Session D), so the bar is positioned from the
  // keyboard's real screen position instead of relying on scrolling.
  const [keyboardUp, setKeyboardUp] = useState(false);
  const [keyboardOverlap, setKeyboardOverlap] = useState(0); // pt of this screen covered by the keyboard
  const screenRef = useRef<View>(null);
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e) => {
      const kb = e?.endCoordinates;
      setKeyboardOverlap(kb?.height ?? 0);
      setKeyboardUp(true);
      const node = screenRef.current as unknown as {
        measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
      } | null;
      if (kb && node?.measureInWindow) {
        node.measureInWindow((_x, y, _w, h) => {
          if (h > 0) setKeyboardOverlap(Math.max(0, y + h - kb.screenY));
        });
      }
    });
    const hide = Keyboard.addListener(hideEvt, () => setKeyboardUp(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const [blurtPhoto, setBlurtPhoto] = useState<string | null>(null); // processed temp URI
  const [selfMark, setSelfMark] = useState<SelfMark | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [finalConfidence, setFinalConfidence] = useState<Confidence | null>(null);
  const [prevBlurt, setPrevBlurt] = useState<Blurt | null>(null);
  const [picking, setPicking] = useState(false);
  // True while the camera / photo sheet is up: it makes the app go 'inactive' and back, which
  // the timer's AppState background-compensation must ignore.
  const pickerOpenRef = useRef(false);
  // Unsaved temp photo (cache dir) to delete if the student leaves without saving.
  const tempPhotoRef = useRef<string | null>(null);
  useEffect(() => {
    tempPhotoRef.current = blurtPhoto;
  }, [blurtPhoto]);
  useEffect(
    () => () => {
      void discardTempPhoto(tempPhotoRef.current);
    },
    [],
  );

  // Synchronous reset when topicId changes — avoids the one-frame flash that
  // useEffect would cause (it fires after the first render with the new topicId).
  const [prevKey, setPrevKey] = useState(sessionKey);

  const [celebration, setCelebration] = useState<{
    emoji: string;
    title: string;
    sub: string;
    link?: string;
  } | null>(null);
  const celebrationAnim = useRef(new Animated.Value(0)).current;

  const [badgeToast, setBadgeToast] = useState<BadgeId | null>(null);
  const badgeQueueRef = useRef<BadgeId[]>([]);

  // Weekly rhythm popup (2.0, replaces the daily streak popup): days checked in this week.
  const [rhythmPopup, setRhythmPopup] = useState<{
    days: number;
    target: number;
    rhythmDays: number;
  } | null>(null);
  const rhythmAnim = useRef(new Animated.Value(0)).current;
  const pendingRhythmRef = useRef<{ days: number; target: number; rhythmDays: number } | null>(
    null,
  );
  const rhythmDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const topicNailedCardRef = useRef<any>(null);
  const subjectClearedCardRef = useRef<any>(null);
  const badgeCardRef = useRef<any>(null);
  const [shareCardData, setShareCardData] = useState<{
    type: 'topic_nailed' | 'subject_cleared';
    topicName?: string;
    subjectName?: string;
    weekDays: number;
    startConf?: number;
    sessionsToNail?: number;
    domainBars?: Array<{ label: string; avgConf: number }>;
    topicCount?: number;
  } | null>(null);

  // Single Animated.Value that counts from timerDuration down to 0 in real time.
  // Started ONCE per session via Animated.timing — runs entirely on the native/UI thread.
  // Derived digit-column translateY values use Animated math ops (also native-thread),
  // so the display updates at 60 fps with zero JS involvement after start.
  const timerAnim = useRef(new Animated.Value(25 * 60)).current;
  const timerAnimComp = useRef<Animated.CompositeAnimation | null>(null);

  // Derived translateY for each digit column.
  // Each column holds a stable digit for its full period, then rolls for exactly 1 second
  // *after* the ones-column wrap (matching how a mechanical odometer works).
  const digitYs = useRef(
    (() => {
      const w10 = Animated.modulo(timerAnim, 10);
      const w60 = Animated.modulo(timerAnim, 60);
      const w600 = Animated.modulo(timerAnim, 600);
      const w6000 = Animated.modulo(timerAnim, 6000);

      // Roll fractions: 0 while stable, ramps 1→0 in the FIRST second after each wrap.
      // The wrap fires when the modulo value jumps from ~0 back to ~period-1 (countdown).
      // So we activate when within is near period-1 and deactivate as it counts down to period-2.
      const roll10 = w10.interpolate({
        inputRange: [0, 9, 9.999],
        outputRange: [0, 0, 1],
        extrapolate: 'clamp',
      });
      const roll60 = w60.interpolate({
        inputRange: [0, 59, 59.999],
        outputRange: [0, 0, 1],
        extrapolate: 'clamp',
      });
      const roll600 = w600.interpolate({
        inputRange: [0, 599, 599.999],
        outputRange: [0, 0, 1],
        extrapolate: 'clamp',
      });

      const roll6000 = w6000.interpolate({
        inputRange: [0, 5999, 5999.999],
        outputRange: [0, 0, 1],
        extrapolate: 'clamp',
      });

      // floor(x) = x - (x % 1)
      const floorOf = (v: Animated.Animated) =>
        Animated.subtract(v as Animated.Value, Animated.modulo(v as Animated.Value, 1));

      // Seconds tens: floor((timerAnim%60)/10)
      // ADD roll so the column starts at oldDigit (floor+1) and animates to newDigit (floor).
      // Clamp to [0,5] to absorb the off-range value at minute boundaries.
      const sTensFloor = floorOf(Animated.divide(w60, 10));
      const sTensRaw = Animated.add(sTensFloor, roll10);
      const sTens = sTensRaw.interpolate({
        inputRange: [0, 5],
        outputRange: [0, 5],
        extrapolate: 'clamp',
      });

      // Minutes ones: floor(timerAnim/60) % 10
      const mOnesFloor = Animated.modulo(floorOf(Animated.divide(timerAnim, 60)), 10);
      const mOnesRaw = Animated.add(mOnesFloor, roll60);
      const mOnes = mOnesRaw.interpolate({
        inputRange: [0, 9],
        outputRange: [0, 9],
        extrapolate: 'clamp',
      });

      // Minutes tens: floor(timerAnim/600) % 10
      const mTensFloor = Animated.modulo(floorOf(Animated.divide(timerAnim, 600)), 10);
      const mTensRaw = Animated.add(mTensFloor, roll600);
      const mTens = mTensRaw.interpolate({
        inputRange: [0, 9],
        outputRange: [0, 9],
        extrapolate: 'clamp',
      });

      // Minutes hundreds: floor(timerAnim/6000). Only rendered for papers over 100 minutes.
      const mHundreds = Animated.add(floorOf(Animated.divide(timerAnim, 6000)), roll6000);

      // Seconds ones: direct modulo, natural 1-second scroll
      const sOnes = Animated.modulo(timerAnim, 10);

      return [
        Animated.multiply(mHundreds, -DIGIT_H as unknown as Animated.Value),
        Animated.multiply(mTens, -DIGIT_H as unknown as Animated.Value),
        Animated.multiply(mOnes, -DIGIT_H as unknown as Animated.Value),
        Animated.multiply(sTens, -DIGIT_H as unknown as Animated.Value),
        Animated.multiply(sOnes, -DIGIT_H as unknown as Animated.Value),
      ];
    })(),
  ).current;

  // The hundreds column fades out under 100 minutes ("99:59", not "099:59").
  const hundredsOpacity = useRef(
    digitYs[0].interpolate({
      inputRange: [-DIGIT_H, 0],
      outputRange: [1, 0],
      extrapolate: 'clamp',
    }),
  ).current;

  // phaseRef / bgTimeRef: let the AppState handler read current phase without stale closures.
  const phaseRef = useRef<typeof phase>('idle');
  const bgTimeRef = useRef<number | null>(null);

  // Colon opacity: looping native animation while running, static 1 otherwise.
  const colonAnim = useRef(new Animated.Value(1)).current;

  const autoDismissRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Inline timer ──────────────────────────────────────────────────────────
  const paper = useMemo(() => {
    if (!timed || !subject) return null;
    const papers = getPapers(subject.name, subject.examLevel);
    return papers.find((p) => p.id === timed.paperId) ?? WHOLE_SUBJECT_PAPER;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey, subject]);
  const timerDuration = timed
    ? (timed.minutes ?? paper?.durationMins ?? DEFAULT_PAPER_MINUTES) * 60
    : topic
      ? getEstimatedMinutes(topic.name) * 60
      : 25 * 60;
  /** The countdown starts one second in, so a 100-minute paper opens on 99:59. */
  const firstDigit = timerDuration - 1 >= 6000 ? 0 : 1;
  const afterTimerRef = useRef(afterTimer);
  afterTimerRef.current = afterTimer;
  const startTimeRef = useRef<number | null>(null);
  const pausedRemaining = useRef<number>(0);
  const currentRemaining = useRef<number>(25 * 60); // always accurate regardless of React batching
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Synchronous reset — must come after refs so we can mutate them during render.
  if (prevKey !== sessionKey) {
    setPrevKey(sessionKey);
    setPhase(timed ? 'idle' : 'checkin');
    setConfidence(null);
    setNote('');
    setNoteOpen(false);
    setBlurtText('');
    setBlurtPhoto(null);
    setSelfMark(null);
    setReveal(null);
    setFinalConfidence(null);
    setPrevBlurt(null);
    pausedRemaining.current = 0;
    currentRemaining.current = 25 * 60;
  }

  function updateTimerDisplay(secs: number) {
    // Snap the native value to the given second (used for resets and background catch-up).
    timerAnim.setValue(Math.max(0, secs));
  }

  function stopTick() {
    if (tickRef.current !== null) {
      clearInterval(tickRef.current);
      tickRef.current = null;
    }
    startTimeRef.current = null;
    // Stop the native Animated.timing so the digit columns freeze.
    if (timerAnimComp.current !== null) {
      timerAnimComp.current.stop();
      timerAnimComp.current = null;
    }
  }

  function startTickFrom(initialSecs: number) {
    stopTick();
    pausedRemaining.current = initialSecs;
    currentRemaining.current = initialSecs;
    startTimeRef.current = Date.now();

    // One continuous native animation drives the digit display for the full duration.
    // It starts once and runs entirely on the UI thread — no JS ticks needed for display.
    timerAnim.setValue(initialSecs);
    timerAnimComp.current = Animated.timing(timerAnim, {
      toValue: 0,
      duration: initialSecs * 1000,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    timerAnimComp.current.start();

    // Interval only tracks wall-clock remaining for background catch-up and done detection.
    tickRef.current = setInterval(() => {
      if (startTimeRef.current === null) return;
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const remaining = Math.max(0, pausedRemaining.current - elapsed);
      currentRemaining.current = remaining;
      if (remaining <= 0) {
        stopTick();
        setPhase(afterTimerRef.current);
      }
    }, 1000);
  }

  // ── "Time's up" alert (timed papers only). Beside the countdown: it never changes it. ──
  /** null = not known yet. False = no notification will come, and the screen says so. */
  const [willAlert, setWillAlert] = useState<boolean | null>(null);
  const alarmArmed = useRef(false);
  /** This screen's paper is stored, in case iOS closes the app. */
  const paperSaved = useRef(false);
  const paperInfo = () => ({
    subjectId,
    paperId: timed!.paperId,
    ...(timed!.series ? { series: timed!.series } : {}),
    ...(timed!.source ? { source: timed!.source } : {}),
    ...(timed!.minutes ? { minutes: timed!.minutes } : {}),
  });
  const armAlarm = (secs: number) => {
    if (!timed) return;
    alarmArmed.current = true;
    const info = paperInfo();
    const endsAt = Date.now() + secs * 1000;
    paperSaved.current = true;
    void saveRunningPaper({ ...info, endsAt });
    void armPaperAlarm(info, endsAt).then((ok) => {
      // Cancelled meanwhile (paused, left): says nothing about permission.
      if (alarmArmed.current) setWillAlert(ok);
    });
  };
  const armAlarmRef = useRef(armAlarm);
  armAlarmRef.current = armAlarm;
  const cancelAlarm = () => {
    // Never clear or cancel one this screen didn't set.
    if (paperSaved.current) {
      paperSaved.current = false;
      void clearRunningPaper();
    }
    if (!alarmArmed.current) return;
    alarmArmed.current = false;
    void cancelPaperAlarm();
  };
  const savePaused = (secs: number) => {
    if (!timed) return;
    paperSaved.current = true;
    void saveRunningPaper({
      ...paperInfo(),
      endsAt: Date.now() + secs * 1000,
      pausedLeft: secs,
    });
  };

  // Told before they press Start.
  useEffect(() => {
    if (!timed) return;
    let live = true;
    void canAlertAtPaperEnd().then((ok) => {
      if (live) setWillAlert(ok);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  // Clean up on unmount
  useEffect(
    () => () => {
      stopTick();
      cancelAlarm();
    },
    [],
  );

  // Side-effects when topicId changes: stop any running tick and reset the display.
  // State is already reset synchronously above (prevKey pattern).
  useEffect(() => {
    stopTick();
    cancelAlarm();
    updateTimerDisplay(25 * 60);
    // The app was closed while this paper was running: carry on with what's left, the same way
    // the resume button does.
    if (timed?.endsAt) {
      const left = Math.floor((timed.endsAt - Date.now()) / 1000);
      if (left > 0) {
        setPhase('running');
        startTickFrom(left);
        armAlarm(left);
      } else {
        // Time ran out before they chose "Carry on": on to the log, and don't ask again.
        void clearRunningPaper();
        void cancelPaperAlarm();
        setPhase('finished');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  // Keep phaseRef current so the AppState handler below never has a stale closure.
  // Leaving 'running' also drops any pending background timestamp, so a stale one can never
  // compensate a later session (e.g. the timer hit 0 while the app was inactive).
  useEffect(() => {
    phaseRef.current = phase;
    if (phase !== 'running') bgTimeRef.current = null;
  }, [phase]);

  // When returning from background, stop the native animation and restart it from
  // the wall-clock-accurate remaining time so display stays in sync.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (pickerOpenRef.current) return; // camera / photo sheet: not a real background trip
      if (nextState !== 'active') {
        if (phaseRef.current === 'running') bgTimeRef.current = Date.now();
      } else if (bgTimeRef.current !== null && phaseRef.current === 'running') {
        const elapsed = Math.floor((Date.now() - bgTimeRef.current) / 1000);
        bgTimeRef.current = null;
        if (elapsed > 0) {
          // Wall-clock anchored: while merely 'inactive' (Control Center, notification shade)
          // JS keeps ticking and currentRemaining already includes that time, so subtracting
          // `elapsed` from it would count it twice. startTimeRef/pausedRemaining are the anchor
          // of the running countdown and are right after both inactive and background trips.
          const remaining =
            startTimeRef.current !== null
              ? Math.max(
                  0,
                  pausedRemaining.current - Math.floor((Date.now() - startTimeRef.current) / 1000),
                )
              : Math.max(0, currentRemaining.current - elapsed);
          if (remaining <= 0) {
            stopTick();
            setPhase(afterTimerRef.current);
          } else {
            startTickFrom(remaining);
            armAlarmRef.current(remaining); // notifications may have just been turned on
          }
        }
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // ──────────────────────────────────────────────────────────────────────────

  const blurtReady = checkinMethodFor(blurtText, blurtPhoto) !== 'tap';
  const vsLastTime = selfMark
    ? lastTimeCopy(compareToLastTime(prevBlurt?.selfMark, selfMark))
    : null;

  useEffect(() => {
    if (phase !== 'running') {
      colonAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(colonAnim, { toValue: 0.15, duration: 500, useNativeDriver: true }),
        Animated.timing(colonAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [phase, colonAnim]);

  // Load topic, allTopics, attempts on mount
  useEffect(() => {
    if (!topicId) return;
    void (async () => {
      const [topics, attempts, blurts] = await Promise.all([
        loadTopics(),
        loadAttempts(),
        loadBlurts(),
      ]);
      const found = topics.find((t) => t.id === topicId) ?? null;
      setPrevBlurt(latestBlurtByTopic(blurts).get(topicId) ?? null);
      setTopic(found);
      setAllTopics(topics);
      setFastLaneIds(getActiveFastLaneIds(topics, attempts));

      // Pre-fill confidence from existing topic value
      if (found && found.confidence && found.confidence > 0) {
        setConfidence(found.confidence as 1 | 2 | 3 | 4 | 5);
      }

      // Pre-fill note from most recent attempt for this topic
      const topicAttempts = attempts.filter((a) => a.topicId === topicId);
      const lastAttempt = topicAttempts[topicAttempts.length - 1];
      if (lastAttempt?.note) setNote(lastAttempt.note);
    })();
  }, [topicId]);

  // Final step: dismisses rhythm popup (if showing) and navigates away.
  const navigateAway = useCallback(() => {
    if (rhythmDismissRef.current) {
      clearTimeout(rhythmDismissRef.current);
      rhythmDismissRef.current = null;
    }
    setRhythmPopup(null);
    navigation.goBack();
    if (returnTo) {
      navigation.getParent<BottomTabNavigationProp<AppTabParamList>>()?.navigate(returnTo);
    }
  }, [navigation, returnTo]);

  // Closes celebration, then shows weekly rhythm popup (if first check-in today), then navigates.
  const closeAndNavigate = useCallback(() => {
    if (autoDismissRef.current) {
      clearTimeout(autoDismissRef.current);
      autoDismissRef.current = null;
    }
    setCelebration(null);
    if (badgeQueueRef.current.length > 0) {
      setBadgeToast(badgeQueueRef.current[0]);
      badgeQueueRef.current = badgeQueueRef.current.slice(1);
    }
    if (pendingRhythmRef.current !== null) {
      const s = pendingRhythmRef.current;
      pendingRhythmRef.current = null;
      setRhythmPopup(s);
      rhythmAnim.setValue(0);
      Animated.spring(rhythmAnim, {
        toValue: 1,
        useNativeDriver: true,
        damping: 14,
        stiffness: 160,
      }).start();
      rhythmDismissRef.current = setTimeout(navigateAway, 2500);
      return;
    }
    navigateAway();
  }, [navigateAway, rhythmAnim]);

  const showCelebration = useCallback(
    (payload: { emoji: string; title: string; sub: string; link?: string }) => {
      setCelebration(payload);
      celebrationAnim.setValue(0);
      Animated.spring(celebrationAnim, {
        toValue: 1,
        useNativeDriver: true,
        damping: 14,
        stiffness: 160,
      }).start();
      // Auto-navigate after 3.5 s — setTimeout is reliable; animation callback is not.
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
      autoDismissRef.current = setTimeout(closeAndNavigate, 3500);
    },
    [celebrationAnim, closeAndNavigate],
  );

  // Clean up timer on unmount
  useEffect(
    () => () => {
      if (autoDismissRef.current) clearTimeout(autoDismissRef.current);
      if (rhythmDismissRef.current) clearTimeout(rhythmDismissRef.current);
    },
    [],
  );

  const openPicker = async (source: PickSource) => {
    if (picking) return;
    setPicking(true);
    pickerOpenRef.current = true;
    try {
      const res = await pickBlurtPhoto(source);
      if (res.status === 'ok') {
        void discardTempPhoto(blurtPhoto); // replaced by a retake
        setBlurtPhoto(res.tempUri);
      } else if (res.status === 'denied') {
        Alert.alert(
          'Camera is off for NailExams',
          'Turn it on in Settings, or type your blurt instead.',
          [
            { text: 'Not now', style: 'cancel' },
            { text: 'Open Settings', onPress: () => void Linking.openSettings() },
          ],
        );
      }
    } catch {
      Alert.alert('That photo didn’t work', 'Try again, or type it instead.');
    } finally {
      // The sheet's 'active' event can arrive just after the picker promise resolves.
      setTimeout(() => {
        pickerOpenRef.current = false;
      }, 800);
      setPicking(false);
    }
  };

  const chooseSelfMark = (mark: SelfMark) => {
    if (confidence === null) return;
    const r = computeReveal(confidence, mark);
    setSelfMark(mark);
    setReveal(r);
    setFinalConfidence(r.suggested);
    setPhase('reveal');
  };

  /** method 'tap' = one-tap save of the felt rating; otherwise saves the blurt as well. */
  const submit = async (method: CheckinMethod = 'tap') => {
    if (busy || !subject || !topic || confidence === null) return;
    const isBlurt = method !== 'tap' && selfMark !== null;
    const savedConf: Confidence = isBlurt ? (finalConfidence ?? confidence) : confidence;

    try {
      setBusy(true);
      const ts = now();

      const attempt: PracticeAttempt = {
        id: uuid(),
        subjectId: subject.id,
        topicId: topic.id,
        ts,
        confidence: savedConf,
        note: note.trim() || undefined,
      };

      await appendAttempt(attempt);

      const idx = allTopics.findIndex((t) => t.id === topic.id);
      let nextAll = allTopics;
      if (idx >= 0) {
        const updated: Topic = {
          ...allTopics[idx],
          confidence: savedConf,
          lastPracticedAt: ts,
          updatedAt: ts,
        };
        nextAll = [...allTopics];
        nextAll[idx] = updated;
        setAllTopics(nextAll);
        await saveTopics(nextAll);
      }

      if (isBlurt) {
        try {
          await recordBlurt({
            topicId: topic.id,
            subjectId: subject.id,
            attemptId: attempt.id,
            text: blurtText,
            tempPhotoUri: blurtPhoto,
            selfMark: selfMark!,
            felt: confidence,
            saved: savedConf,
          });
        } catch {
          Alert.alert(
            'Page not saved',
            'Your rating is saved, but we couldn’t keep this page. Sorry about that.',
          );
        }
      }

      // Allow-listed payload: blurt text/photos never reach logEvent/PostHog.
      await logEvent(
        'practice_checkin_saved',
        buildCheckinPayload({
          subjectId: subject.id,
          topicId: topic.id,
          confidence: savedConf,
          noteLen: note.trim().length,
          method: isBlurt ? method : 'tap',
          selfMark: isBlurt ? selfMark! : undefined,
        }),
      );
      // Beta: a rating is only a feeling. No level-ups, popups, badges or share cards around it.
      if (BETA_ALL_FREE) {
        if (isBlurt) closeAndNavigate();
        else showCelebration({ emoji: '👍', title: COPY.savedTitle, sub: COPY.savedSub });
        return;
      }

      const [allAttempts, plan, planConfig] = await Promise.all([
        loadAttempts(),
        loadPlan(),
        loadPlanConfig(),
      ]);
      void maybePromptOnNailedIt(savedConf, allAttempts.length);
      const rhythm = computeWeeklyRhythm(
        allAttempts,
        new Date(),
        planConfig.studyDays?.length ?? 5,
      );

      // Show the weekly rhythm popup if this is the first check-in of today.
      const todayMidnight = new Date();
      todayMidnight.setHours(0, 0, 0, 0);
      if (allAttempts.filter((a) => a.ts >= todayMidnight.getTime()).length === 1) {
        pendingRhythmRef.current = {
          days: rhythm.daysThisWeek,
          target: rhythm.target,
          rhythmDays: rhythm.rhythmDays,
        };
      }

      const allSubjectTopics = nextAll.filter((t) => t.subjectId === subject.id);
      const allNowHigh = allSubjectTopics.every((t) =>
        t.id === topic.id ? savedConf >= 4 : (t.confidence ?? 0) >= 4,
      );
      const pastPaperLink = getPastPaperLink(subject.examLevel, subject.name);

      const badgesChecked = checkForNewBadges().then((newBadges) => {
        if (newBadges.length > 0) {
          void markBadgesSeen(newBadges);
          badgeQueueRef.current = newBadges;
        }
      });

      const weekDays = rhythm.daysThisWeek;

      if (allNowHigh && allSubjectTopics.length > 0 && savedConf >= 4) {
        void logEvent('subject_completed', { subjectId: subject.id });
        const domainBars = (() => {
          const map = new Map<string, number[]>();
          for (const t of allSubjectTopics) {
            const ci = t.id === topic.id ? savedConf : (t.confidence ?? 0);
            const prefix = t.name.includes(': ') ? t.name.split(': ')[0] : 'General';
            const arr = map.get(prefix) ?? [];
            arr.push(ci);
            map.set(prefix, arr);
          }
          return [...map.entries()].map(([label, confs]) => ({
            label,
            avgConf: confs.reduce((s, c) => s + c, 0) / confs.length,
          }));
        })();
        setShareCardData({
          type: 'subject_cleared',
          subjectName: subject.name,
          topicCount: allSubjectTopics.length,
          domainBars,
          weekDays,
        });
        showCelebration({
          emoji: '🏆',
          title: `${subject.name} complete!`,
          sub: 'All topics at confident or above',
        });
      } else {
        const LEVEL_CONTENT: Record<number, { emoji: string; titles: string[]; sub: string }> = {
          1: {
            emoji: '💪',
            titles: ['Keep going!', "You've got this!", "Don't give up!"],
            sub: 'This one needs work — keep revisiting it.',
          },
          2: {
            emoji: '📖',
            titles: ['Getting there!', 'Keep at it!', 'A bit more to go!'],
            sub: 'A few more practice sessions will help.',
          },
          3: {
            emoji: '👍',
            titles: ['Way to go!', 'Keep revising!', 'Good progress!'],
            sub: "You're building solid understanding.",
          },
          4: {
            emoji: '⭐',
            titles: ['Almost nailed it!', 'So close!', 'Nearly there!'],
            sub: "One more push and you'll have this.",
          },
          5: {
            emoji: '🎯',
            titles: ['Nailed it!', 'Outstanding!', 'Brilliant work!'],
            sub: topic.name,
          },
        };
        const lvl = LEVEL_CONTENT[savedConf]!;
        const title = lvl.titles[Math.floor(Math.random() * lvl.titles.length)];
        const link = savedConf <= 2 && pastPaperLink ? pastPaperLink : undefined;
        if (savedConf === 5) {
          void logEvent('topic_nailed', { topicId: topic.id, subjectId: subject.id });
          const topicAttempts = allAttempts
            .filter((a) => a.topicId === topic.id)
            .sort((a, b) => a.ts - b.ts);
          const startConf = topicAttempts.length > 0 ? topicAttempts[0].confidence : 1;
          setShareCardData({
            type: 'topic_nailed',
            topicName: topic.name,
            subjectName: subject.name,
            weekDays,
            startConf,
            sessionsToNail: topicAttempts.length,
          });
        }
        if (isBlurt && savedConf !== 5) {
          // Blurt path (product review F1): the reveal is the celebration. Skip the level
          // overlay so its copy can't undo the reveal; level 5 and subject cleared keep theirs
          // (they carry Share). Wait for badges so the toast still shows, then rhythm popup.
          await badgesChecked;
          closeAndNavigate();
        } else {
          showCelebration({ emoji: lvl.emoji, title, sub: lvl.sub, link });
        }
      }
    } catch {
      Alert.alert('Save failed', 'Your rating could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  /** After a timed paper: leave this screen, then open the log on that paper. */
  const logPaper = () => {
    if (!timed) return;
    stopTick();
    navigateAway();
    openLogMarks({
      entryPoint: returnTo === 'Home' ? 'exam_detail' : 'today',
      subjectId,
      paperId: timed.paperId,
      ...(timed.minutes ? { kind: 'quick' } : { kind: 'paper', timed: true }),
      ...(timed.series ? { series: timed.series } : {}),
      ...(timed.source ? { source: timed.source } : {}),
    });
  };
  const leaveTimer = () => {
    stopTick();
    navigateAway();
  };
  const startTimer = () => {
    setPhase('running');
    startTickFrom(Math.max(0, timerDuration - 1));
    armAlarm(Math.max(0, timerDuration - 1));
  };

  if (timed ? !subject : !topic) {
    return <View style={styles.container} />;
  }

  // A timed paper with a series we hold PDFs for opens that exact paper (and its mark scheme).
  const pdfs = timed ? getPaperPdfs(timed.paperId, timed.series) : undefined;
  const pastPapers =
    pdfs?.qp ?? (subject ? getPastPaperLink(subject.examLevel, subject.name) : undefined);
  const paperName =
    paper && subject
      ? [subjectDisplayName(subject.name), paperShortLabel(paper)].filter(Boolean).join(' ')
      : '';
  const tileTag = timed
    ? timed.minutes
      ? COPY.tagTiming
      : COPY.tagTimed
    : offerBlurt
      ? COPY.tagBlurt
      : COPY.tagRate;
  const tileTitle = timed
    ? [
        paperName,
        timed.series ? seriesLabel(timed.series) : timed.source ? SOURCE_LABEL[timed.source] : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : (topic?.name ?? '');

  const noAlertNote = (
    <View style={styles.noAlert}>
      <Text style={styles.noAlertText}>{COPY.noAlert}</Text>
      <Pressable
        onPress={() => void Linking.openSettings()}
        hitSlop={10}
        accessibilityRole="button"
      >
        <Text style={styles.finishLinkText}>{COPY.openSettings}</Text>
      </Pressable>
    </View>
  );

  return (
    <>
      <SafeAreaView style={styles.container} ref={screenRef}>
        <Glow tone="ready" />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <View style={styles.frame}>
            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            >
              {/* ── Session context tile ── */}
              <View style={styles.sessionTile}>
                <Text style={styles.sessionTileTag}>{tileTag}</Text>
                {subject && !timed && (
                  <Text style={styles.sessionTileSubject} numberOfLines={1}>
                    {subjectDisplayName(subject.name)}
                  </Text>
                )}
                <Text style={styles.sessionTileTopic} numberOfLines={3}>
                  {tileTitle}
                </Text>
                {timed && (
                  <Text style={styles.sessionTileSubject}>
                    {durationLabel(Math.round(timerDuration / 60))}
                  </Text>
                )}
              </View>

              {/* Phase: idle — timed paper only. Nothing starts until they press Start. */}
              {phase === 'idle' && timed && (
                <>
                  <Text style={styles.timedBody}>
                    {timed.minutes ? COPY.timingBody : COPY.timedBody}
                  </Text>
                  {paper && !timed.minutes && (
                    <Pressable
                      onPress={() => setPickingPaper(true)}
                      style={styles.pastPaperLink}
                      accessibilityRole="button"
                    >
                      <Text style={styles.pastPaperLinkText}>{TIMED_PICK_COPY.change}</Text>
                    </Pressable>
                  )}
                  {pickingPaper && paper && (
                    <TimedPaperSheet
                      subjectId={subjectId}
                      paper={paper}
                      title={paperName}
                      value={
                        timed.series || timed.source
                          ? { series: timed.series, source: timed.source }
                          : undefined
                      }
                      cta={TIMED_PICK_COPY.use}
                      onPick={({ series, source }) => {
                        setPickingPaper(false);
                        navigation.setParams({ series, source });
                      }}
                      onClose={() => setPickingPaper(false)}
                    />
                  )}
                  {willAlert === false && noAlertNote}
                  <Pressable
                    style={styles.startBtn}
                    onPress={startTimer}
                    accessibilityRole="button"
                  >
                    <Text style={styles.startBtnText}>{COPY.start}</Text>
                  </Pressable>
                  {pastPapers && (
                    <Pressable
                      onPress={() => void Linking.openURL(pastPapers)}
                      style={styles.pastPaperLink}
                      accessibilityRole="link"
                    >
                      <Text style={styles.pastPaperLinkText}>
                        {pdfs && timed.series
                          ? COPY.openPaper(seriesLabel(timed.series))
                          : COPY.openPapers}
                      </Text>
                    </Pressable>
                  )}
                  <Pressable onPress={leaveTimer} style={styles.exitBtn} accessibilityRole="button">
                    <Text style={styles.exitBtnText}>{COPY.notNow}</Text>
                  </Pressable>
                </>
              )}

              {/* Phase: finished — timed paper only: mark it, then log it. */}
              {phase === 'finished' && timed && (
                <>
                  <Text style={styles.stepTitle}>{COPY.finishedTitle}</Text>
                  <Text style={styles.stepSub}>
                    {timed.minutes ? COPY.finishedTimingBody : COPY.finishedBody}
                  </Text>
                  <Pressable style={styles.startBtn} onPress={logPaper} accessibilityRole="button">
                    <Text style={styles.startBtnText}>{COPY.logIt}</Text>
                  </Pressable>
                  {pdfs && (
                    <Pressable
                      onPress={() => void Linking.openURL(pdfs.ms).catch(() => {})}
                      style={styles.pastPaperLink}
                      accessibilityRole="link"
                    >
                      <Text style={styles.pastPaperLinkText}>{COPY.markScheme}</Text>
                    </Pressable>
                  )}
                  <Pressable onPress={leaveTimer} style={styles.exitBtn} accessibilityRole="button">
                    <Text style={styles.exitBtnText}>{COPY.logLater}</Text>
                  </Pressable>
                </>
              )}

              {/* Phase: running / paused — timer block */}
              {(phase === 'running' || phase === 'paused') && (
                <>
                  <View style={styles.timerBlock}>
                    <View>
                      <View style={styles.timerDigits}>
                        {digitYs.slice(firstDigit).map((yAnim, i) => (
                          <React.Fragment key={i + firstDigit}>
                            {i + firstDigit === 3 && (
                              <Animated.Text style={[styles.timerNumber, { opacity: colonAnim }]}>
                                :
                              </Animated.Text>
                            )}
                            <Animated.View
                              style={[
                                { height: DIGIT_H, overflow: 'hidden' },
                                i + firstDigit === 0 && { opacity: hundredsOpacity },
                              ]}
                            >
                              <Animated.View style={{ transform: [{ translateY: yAnim }] }}>
                                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                                  <Text
                                    key={d}
                                    style={[
                                      styles.timerNumber,
                                      { lineHeight: DIGIT_H, height: DIGIT_H },
                                    ]}
                                  >
                                    {d}
                                  </Text>
                                ))}
                              </Animated.View>
                            </Animated.View>
                          </React.Fragment>
                        ))}
                      </View>
                      <Text style={styles.timerStatus}>
                        {phase === 'paused' ? 'paused' : 'remaining'}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        if (phase === 'running') {
                          const elapsed =
                            startTimeRef.current !== null
                              ? Math.floor((Date.now() - startTimeRef.current) / 1000)
                              : 0;
                          const remaining = Math.max(0, pausedRemaining.current - elapsed);
                          stopTick();
                          cancelAlarm();
                          savePaused(remaining);
                          currentRemaining.current = remaining;
                          // Settle the odometer on the whole second resume will start from, so a pause
                          // mid-roll doesn't freeze a half-scrolled digit (same snap resume does).
                          updateTimerDisplay(remaining);
                          setPhase('paused');
                        } else {
                          setPhase('running');
                          startTickFrom(currentRemaining.current);
                          armAlarm(currentRemaining.current);
                        }
                      }}
                      style={styles.timerPauseBtn}
                      accessibilityRole="button"
                      accessibilityLabel={phase === 'running' ? 'Pause the timer' : 'Carry on'}
                    >
                      <Ionicons
                        name={phase === 'running' ? 'pause' : 'play'}
                        size={28}
                        color="#FFFFFF"
                      />
                    </Pressable>
                  </View>

                  {topic && (
                    <View style={styles.tipBlock}>
                      <Ionicons name="bulb-outline" size={20} color={theme.colors.textPrimary} />
                      <Text style={styles.tipText}>
                        {getTipForSession(
                          topic.confidence ?? 0,
                          fastLaneIds.has(topic.id),
                          topic.id,
                        )}
                      </Text>
                    </View>
                  )}

                  {timed && willAlert === false ? (
                    noAlertNote
                  ) : timed && phase === 'paused' ? null : (
                    <Text style={styles.bgHint}>
                      {timed && willAlert ? COPY.backgroundAlert : COPY.background}
                    </Text>
                  )}

                  {pastPapers && (
                    <Pressable
                      onPress={() => void Linking.openURL(pastPapers)}
                      style={styles.pastPaperLink}
                      accessibilityRole="link"
                    >
                      <Text style={styles.pastPaperLinkText}>{COPY.openPapers}</Text>
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() => {
                      stopTick();
                      cancelAlarm();
                      setPhase(afterTimer);
                    }}
                    style={styles.exitBtn}
                    accessibilityRole="button"
                  >
                    <Text style={styles.exitBtnText}>
                      {timed ? COPY.finishEarly : COPY.finishTopic}
                    </Text>
                  </Pressable>
                  {timed && (
                    <Pressable
                      onPress={leaveTimer}
                      style={styles.finishLink}
                      accessibilityRole="button"
                    >
                      <Text style={styles.finishLinkText}>{COPY.stop}</Text>
                    </Pressable>
                  )}
                </>
              )}

              {/* Phase: checkin — confidence selector */}
              {phase === 'checkin' && (
                <>
                  <Text style={styles.stepTitle}>{COPY.feelTitle}</Text>
                  <Text style={styles.stepSub}>{offerBlurt ? COPY.feelBlurt : COPY.feelRate}</Text>
                  <View style={styles.confSelector}>
                    {([1, 2, 3, 4, 5] as const).map((v) => {
                      const selected = confidence === v;
                      return (
                        <Pressable
                          key={v}
                          style={[
                            styles.confBtn,
                            selected && {
                              backgroundColor: CONF_BAR_COLORS[v - 1],
                              borderColor: CONF_BAR_COLORS[v - 1],
                            },
                          ]}
                          onPress={() => setConfidence(v)}
                        >
                          <Text style={[styles.confBtnText, selected && { color: '#FFF' }]}>
                            {v}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {!offerBlurt && (
                    <>
                      <Text style={styles.label}>Note (optional)</Text>
                      <TextInput
                        value={note}
                        onChangeText={setNote}
                        placeholder="What did you struggle with?"
                        placeholderTextColor={theme.colors.textMuted}
                        style={styles.noteInput}
                        multiline
                        editable={!busy}
                      />
                    </>
                  )}

                  {offerBlurt ? (
                    <>
                      <Pressable
                        style={[styles.saveBtn, (busy || confidence === null) && { opacity: 0.4 }]}
                        onPress={() => setPhase('blurt')}
                        disabled={busy || confidence === null}
                      >
                        <Text style={styles.saveBtnText}>{COPY.blurt}</Text>
                      </Pressable>
                      <Text style={styles.proveHint}>
                        Write what you remember, then check your notes. About 3 minutes.
                      </Text>
                      <Pressable
                        style={[
                          styles.tapPathBtn,
                          (busy || confidence === null) && { opacity: 0.4 },
                        ]}
                        onPress={() => void submit('tap')}
                        disabled={busy || confidence === null}
                      >
                        <Text style={styles.tapPathBtnText}>
                          {busy ? 'Saving…' : 'Just save my rating'}
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <Pressable
                      style={[styles.saveBtn, (busy || confidence === null) && { opacity: 0.4 }]}
                      onPress={() => void submit('tap')}
                      disabled={busy || confidence === null}
                    >
                      <Text style={styles.saveBtnText}>{busy ? COPY.saving : COPY.save}</Text>
                    </Pressable>
                  )}
                  {confidence === null && <Text style={styles.saveHint}>Pick a number first</Text>}
                  {offerBlurt && (
                    <Pressable
                      style={styles.finishLink}
                      onPress={startTimer}
                      disabled={busy}
                      accessibilityRole="button"
                    >
                      <Text style={styles.finishLinkText}>
                        {COPY.timeIt(Math.round(timerDuration / 60))}
                      </Text>
                    </Pressable>
                  )}
                  {prevBlurt && topicId && (
                    <Pressable
                      onPress={() => navigation.navigate('Blurts', { topicId })}
                      style={styles.finishLink}
                      accessibilityRole="button"
                    >
                      <Text style={styles.finishLinkText}>{COPY.yourPages}</Text>
                    </Pressable>
                  )}
                  <Pressable style={styles.exitBtn} onPress={closeAndNavigate} disabled={busy}>
                    <Text style={styles.exitBtnText}>{COPY.notNow}</Text>
                  </Pressable>
                </>
              )}

              {/* Phase: blurt — write or photograph everything from memory (no timer) */}
              {phase === 'blurt' && confidence !== null && (
                <>
                  <Text style={styles.stepTitle}>Notes away. What do you remember?</Text>
                  <Text style={styles.stepSub}>
                    Type it here, or write it on paper and snap it. About 3 minutes. No peeking.
                  </Text>

                  <TextInput
                    value={blurtText}
                    onChangeText={setBlurtText}
                    placeholder="Keywords, definitions, equations, steps…"
                    placeholderTextColor={theme.colors.textMuted}
                    style={[styles.blurtInput, keyboardUp && styles.blurtInputTyping]}
                    multiline
                    editable={!busy}
                  />

                  {blurtPhoto ? (
                    <>
                      <Image
                        source={{ uri: blurtPhoto }}
                        style={styles.photoPreview}
                        resizeMode="contain"
                      />
                      <View style={styles.photoActions}>
                        <Pressable onPress={() => void openPicker('camera')} disabled={picking}>
                          <Text style={styles.photoActionText}>Retake</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            void discardTempPhoto(blurtPhoto);
                            setBlurtPhoto(null);
                          }}
                        >
                          <Text style={styles.photoActionText}>Remove photo</Text>
                        </Pressable>
                      </View>
                    </>
                  ) : (
                    <View style={styles.photoRow}>
                      <Pressable
                        style={styles.photoBtn}
                        onPress={() => void openPicker('camera')}
                        disabled={picking}
                      >
                        <Text style={styles.photoBtnText}>Photo of my page</Text>
                      </Pressable>
                      <Pressable
                        style={styles.photoBtn}
                        onPress={() => void openPicker('library')}
                        disabled={picking}
                      >
                        <Text style={styles.photoBtnText}>Choose a photo</Text>
                      </Pressable>
                    </View>
                  )}

                  {/* Notes are a free 1.x feature: kept on the blurt path, collapsed under the blurt. */}
                  <Pressable
                    style={styles.noteToggle}
                    onPress={() => setNoteOpen((o) => !o)}
                    disabled={busy}
                  >
                    <Text style={styles.noteToggleText}>
                      {noteOpen
                        ? 'Note (optional) ▾'
                        : note.trim()
                          ? 'Note (optional) · edit ›'
                          : 'Note (optional) ›'}
                    </Text>
                  </Pressable>
                  {noteOpen && (
                    <TextInput
                      value={note}
                      onChangeText={setNote}
                      placeholder="What did you struggle with?"
                      placeholderTextColor={theme.colors.textMuted}
                      style={styles.noteInput}
                      multiline
                      editable={!busy}
                    />
                  )}

                  <Pressable
                    style={[styles.saveBtn, (!blurtReady || picking) && { opacity: 0.4 }]}
                    onPress={() => setPhase('mark')}
                    disabled={!blurtReady || picking}
                  >
                    <Text style={styles.saveBtnText}>Check it against my notes</Text>
                  </Pressable>
                  <Text style={styles.saveHint}>Your page stays on your phone.</Text>

                  <Pressable
                    style={styles.tapPathBtn}
                    onPress={() => void submit('tap')}
                    disabled={busy || picking}
                  >
                    <Text style={styles.tapPathBtnText}>
                      {busy ? 'Saving…' : `Skip, just save my rating (${confidence})`}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={styles.finishLink}
                    onPress={() => setPhase('checkin')}
                    disabled={busy || picking}
                  >
                    <Text style={styles.finishLinkText}>Change my rating</Text>
                  </Pressable>
                </>
              )}

              {/* Phase: mark — self-mark against their own notes */}
              {phase === 'mark' && confidence !== null && (
                <>
                  <Text style={styles.stepTitle}>Notes out. How much did you get?</Text>
                  <Text style={styles.stepSub}>
                    Compare with your notes or the spec. Be honest: your page stays on your phone.
                  </Text>
                  {(['most', 'some', 'not_much'] as const).map((m) => (
                    <Pressable key={m} style={styles.markBtn} onPress={() => chooseSelfMark(m)}>
                      <Text style={styles.markBtnText}>
                        {m === 'most' ? 'Most of it' : m === 'some' ? 'Some of it' : 'Not much'}
                      </Text>
                    </Pressable>
                  ))}
                  <Pressable style={styles.finishLink} onPress={() => setPhase('blurt')}>
                    <Text style={styles.finishLinkText}>Back to my blurt</Text>
                  </Pressable>
                </>
              )}

              {/* Phase: reveal — you felt X, you knew Y */}
              {phase === 'reveal' && reveal && selfMark && (
                <>
                  <View style={styles.revealCard}>
                    <View style={styles.revealPills}>
                      <View style={styles.revealPillCol}>
                        <View
                          style={[
                            styles.revealPill,
                            { backgroundColor: CONF_BAR_COLORS[reveal.felt - 1] },
                          ]}
                        >
                          <Text style={styles.revealPillNum}>{reveal.felt}</Text>
                        </View>
                        <Text style={styles.revealPillLabel}>You said</Text>
                      </View>
                      <Text style={styles.revealArrow}>→</Text>
                      <View style={styles.revealPillCol}>
                        <View
                          style={[
                            styles.revealPill,
                            { backgroundColor: CONF_BAR_COLORS[reveal.suggested - 1] },
                          ]}
                        >
                          <Text style={styles.revealPillNum}>{reveal.suggested}</Text>
                        </View>
                        <Text style={styles.revealPillLabel}>Your page</Text>
                      </View>
                    </View>
                    <Text style={styles.revealTitle}>{revealCopy(reveal).title}</Text>
                    <Text style={styles.revealSub}>{revealCopy(reveal).sub}</Text>
                    {vsLastTime && <Text style={styles.revealLastTime}>{vsLastTime}</Text>}
                  </View>

                  {prevBlurt && (
                    <View style={styles.compareRow}>
                      {[
                        {
                          label: 'Last time',
                          text: prevBlurt.text,
                          uri: prevBlurt.photoFile ? photoUri(prevBlurt.photoFile) : null,
                        },
                        { label: 'Today', text: blurtText.trim(), uri: blurtPhoto },
                      ].map((c) => (
                        <View key={c.label} style={styles.compareCol}>
                          <Text style={styles.compareLabel}>{c.label}</Text>
                          {c.uri ? (
                            <Image
                              source={{ uri: c.uri }}
                              style={styles.compareImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <Text style={styles.compareText} numberOfLines={7}>
                              {c.text || '—'}
                            </Text>
                          )}
                        </View>
                      ))}
                    </View>
                  )}

                  <Text style={styles.label}>Save as</Text>
                  <View style={styles.confSelector}>
                    {([1, 2, 3, 4, 5] as const).map((v) => {
                      const selected = finalConfidence === v;
                      return (
                        <Pressable
                          key={v}
                          style={[
                            styles.confBtn,
                            selected && {
                              backgroundColor: CONF_BAR_COLORS[v - 1],
                              borderColor: CONF_BAR_COLORS[v - 1],
                            },
                          ]}
                          onPress={() => setFinalConfidence(v)}
                        >
                          <Text style={[styles.confBtnText, selected && { color: '#FFF' }]}>
                            {v}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.suggestHelper}>{suggestedHelperCopy(reveal.suggested)}</Text>

                  <Pressable
                    style={[styles.saveBtn, busy && { opacity: 0.4 }]}
                    onPress={() => void submit(checkinMethodFor(blurtText, blurtPhoto))}
                    disabled={busy}
                  >
                    <Text style={styles.saveBtnText}>{busy ? 'Saving…' : COPY.save}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.finishLink}
                    onPress={() => setPhase('mark')}
                    disabled={busy}
                  >
                    <Text style={styles.finishLinkText}>Change my mark</Text>
                  </Pressable>
                </>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Keyboard bar for the blurt phase: sits on the keyboard's top edge (see keyboardOverlap). */}
      {keyboardUp && phase === 'blurt' && (
        <View style={[styles.keyboardBar, { bottom: keyboardOverlap }]}>
          <Pressable
            onPress={() => Keyboard.dismiss()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Done, hide keyboard"
          >
            <Text style={styles.keyboardBarDone}>Done</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              setPhase('mark');
            }}
            disabled={!blurtReady || picking}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Check it against my notes"
            style={(!blurtReady || picking) && { opacity: 0.4 }}
          >
            <Text style={styles.keyboardBarDone}>Check it →</Text>
          </Pressable>
        </View>
      )}

      {/* Celebration overlay */}
      {celebration && (
        <Animated.View
          style={{
            ...StyleSheet.absoluteFillObject,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: celebrationAnim,
            transform: [
              { scale: celebrationAnim.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) },
            ],
          }}
        >
          <Pressable style={StyleSheet.absoluteFillObject} onPress={closeAndNavigate} />
          <Pressable
            style={{
              backgroundColor: 'rgba(20,32,27,0.96)',
              borderRadius: 28,
              paddingHorizontal: 32,
              paddingVertical: 28,
              alignItems: 'center',
              gap: 10,
              marginHorizontal: 32,
            }}
            onPress={closeAndNavigate}
          >
            <Text style={{ fontSize: 64 }}>{celebration.emoji}</Text>
            <Text
              style={{
                fontSize: 22,
                fontWeight: '800',
                color: '#FFFFFF',
                textAlign: 'center',
                letterSpacing: -0.3,
              }}
            >
              {celebration.title}
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: 'rgba(255,255,255,0.8)',
                textAlign: 'center',
                lineHeight: 19,
              }}
            >
              {celebration.sub}
            </Text>
            {celebration.link && (
              <Pressable
                onPress={() => {
                  closeAndNavigate();
                  void Linking.openURL(celebration.link!);
                }}
                style={{
                  marginTop: 4,
                  backgroundColor: 'rgba(255,255,255,0.1)',
                  borderRadius: 12,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.2)',
                }}
              >
                <Text
                  style={{ fontSize: 13, fontWeight: '600', color: '#FAC775', textAlign: 'center' }}
                >
                  Need more help? Find past questions →
                </Text>
              </Pressable>
            )}
            <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>
              tap to dismiss
            </Text>

            {shareCardData && (
              <Pressable
                onPress={() => {
                  const ref =
                    shareCardData.type === 'topic_nailed'
                      ? topicNailedCardRef
                      : subjectClearedCardRef;
                  void shareCardImage(
                    ref,
                    `I just ${shareCardData.type === 'topic_nailed' ? 'nailed' : 'cleared'} ${shareCardData.subjectName ?? shareCardData.topicName} on NailExams!`,
                    'share_card',
                    { type: shareCardData.type },
                  );
                }}
                style={{
                  marginTop: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  borderRadius: 10,
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                }}
              >
                <Text style={{ fontSize: 14 }}>📤</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFF' }}>Share</Text>
              </Pressable>
            )}
          </Pressable>
        </Animated.View>
      )}

      {/* Weekly rhythm popup (no loss aversion: celebrates the week so far, never "keep it going") */}
      {rhythmPopup !== null && (
        <Animated.View
          style={{
            ...StyleSheet.absoluteFillObject,
            alignItems: 'center',
            justifyContent: 'center',
            opacity: rhythmAnim,
            transform: [
              { scale: rhythmAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
            ],
          }}
        >
          <Pressable style={StyleSheet.absoluteFillObject} onPress={navigateAway} />
          <Pressable
            style={{
              backgroundColor: 'rgba(20,32,27,0.96)',
              borderRadius: 28,
              paddingHorizontal: 32,
              paddingVertical: 28,
              alignItems: 'center',
              gap: 8,
              marginHorizontal: 32,
            }}
            onPress={navigateAway}
          >
            <Text style={{ fontSize: 64 }}>📅</Text>
            <Text
              style={{ fontSize: 34, fontWeight: '800', color: '#FAC775', letterSpacing: -0.5 }}
            >
              +1
            </Text>
            <Text
              style={{
                fontSize: 22,
                fontWeight: '800',
                color: '#FFFFFF',
                textAlign: 'center',
                letterSpacing: -0.3,
              }}
            >
              {rhythmPopupCopy(rhythmPopup.days, rhythmPopup.target, rhythmPopup.rhythmDays).title}
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: 'rgba(255,255,255,0.8)',
                textAlign: 'center',
                lineHeight: 19,
              }}
            >
              {rhythmPopupCopy(rhythmPopup.days, rhythmPopup.target, rhythmPopup.rhythmDays).body}
            </Text>
            <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 4 }}>
              tap to dismiss
            </Text>
          </Pressable>
        </Animated.View>
      )}

      {/* Off-screen share cards */}
      {shareCardData?.type === 'topic_nailed' && (
        <TopicNailedCard
          cardRef={topicNailedCardRef}
          topicName={shareCardData.topicName ?? ''}
          subjectName={shareCardData.subjectName ?? ''}
          weekDays={shareCardData.weekDays}
          startConf={shareCardData.startConf ?? 1}
          sessionsToNail={shareCardData.sessionsToNail ?? 1}
        />
      )}
      {shareCardData?.type === 'subject_cleared' && (
        <SubjectClearedCard
          cardRef={subjectClearedCardRef}
          subjectName={shareCardData.subjectName ?? ''}
          topicCount={shareCardData.topicCount ?? 0}
          domainBars={shareCardData.domainBars ?? []}
          weekDays={shareCardData.weekDays}
        />
      )}
      {badgeToast && BADGE_BY_ID.get(badgeToast) && (
        <BadgeUnlockCard cardRef={badgeCardRef} badge={BADGE_BY_ID.get(badgeToast)!} weekDays={0} />
      )}

      {/* Badge toast */}
      {badgeToast &&
        (() => {
          const def = BADGE_BY_ID.get(badgeToast);
          if (!def) return null;
          return (
            <Pressable
              onPress={() => setBadgeToast(null)}
              style={{
                position: 'absolute',
                bottom: 32,
                left: 16,
                right: 16,
                backgroundColor: theme.colors.cardBg,
                borderRadius: 16,
                padding: 16,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                shadowColor: '#000',
                shadowOpacity: 0.12,
                shadowRadius: 16,
                shadowOffset: { width: 0, height: 4 },
                elevation: 8,
                borderWidth: 1,
                borderColor: theme.colors.cardBorder,
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  backgroundColor: '#EEEDFE',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 22 }}>{def.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '600',
                    color: '#7F77DD',
                    textTransform: 'uppercase',
                    letterSpacing: 0.4,
                    marginBottom: 2,
                  }}
                >
                  Badge unlocked
                </Text>
                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.colors.textPrimary }}>
                  {def.name}
                </Text>
                <Text style={{ fontSize: 11, color: theme.colors.textMuted, marginTop: 1 }}>
                  {def.description}
                </Text>
                <Pressable
                  onPress={() =>
                    void shareCardImage(
                      badgeCardRef,
                      `I just unlocked the "${def.name}" badge on NailExams! ${def.emoji}`,
                      'share_badge',
                      { badgeId: badgeToast },
                    )
                  }
                  style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                >
                  <Text style={{ fontSize: 11, color: '#7F77DD', fontWeight: '600' }}>
                    📤 Share badge
                  </Text>
                </Pressable>
              </View>
              <Pressable onPress={() => setBadgeToast(null)}>
                <Text style={{ color: theme.colors.textMuted, fontSize: 18 }}>×</Text>
              </Pressable>
            </Pressable>
          );
        })()}
    </>
  );
}

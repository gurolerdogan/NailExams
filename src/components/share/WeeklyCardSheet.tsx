import React, { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Text } from '../ui/Text';
import { useTheme } from '../../context/ThemeContext';
import { paperLabel } from '../../constants/todayCopy';
import { shareCardImage } from './shareCard';
import WeeklyCard from './WeeklyCard';
import { weeklyCardRangeLabel, weeklyCardWindow } from '../../utils/weeklyCard';
import { marksStats, type MarksModel } from '../../utils/marksReadiness';
import type { Theme } from '../../themes';

export type WeeklyMarks = ReturnType<typeof marksStats> & {
  rangeLabel: string;
  /** Something to show at all. */
  any: boolean;
};

/** The week the card is about: this week, or last week on a Monday. */
export function weeklyMarks(model: MarksModel, now: Date): WeeklyMarks {
  const window = weeklyCardWindow(now);
  const stats = marksStats(model, window);
  return {
    ...stats,
    rangeLabel: weeklyCardRangeLabel(window),
    any: stats.banked + stats.wonBack + stats.redone > 0,
  };
}

/** Preview + share. Student-initiated; scores are off until they switch them on, every time. */
export default function WeeklyCardSheet({
  visible,
  onClose,
  week,
  model,
}: {
  visible: boolean;
  onClose: () => void;
  week: WeeklyMarks;
  model: MarksModel;
}) {
  const { theme } = useTheme();
  const styles = createStyles(theme);
  const cardRef = useRef<any>(null);
  const [showBars, setShowBars] = useState(false);

  const bars = model.papers
    .filter((p) => !p.hidden && p.state === 'shown')
    .map((p) => ({
      key: p.key,
      label: paperLabel(p),
      percent: p.percent ?? 0,
      color: p.color ?? '#1D9E75',
    }));

  const close = () => {
    setShowBars(false);
    onClose();
  };
  const share = async () => {
    await shareCardImage(
      cardRef,
      `${week.banked} marks banked this week on NailExams.`,
      'share_card',
      { type: 'weekly' },
    );
    close();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close}>
        <Pressable onPress={() => {}} style={styles.sheet}>
          <ScrollView contentContainerStyle={styles.content}>
            <WeeklyCard
              cardRef={cardRef}
              rangeLabel={week.rangeLabel}
              banked={week.banked}
              wonBack={week.wonBack}
              redone={week.redone}
              bars={showBars ? bars : []}
            />
            {bars.length > 0 && (
              <View style={styles.toggle}>
                <Text style={styles.toggleText}>Show my bars</Text>
                <Switch
                  value={showBars}
                  onValueChange={setShowBars}
                  accessibilityLabel="Show my bars"
                />
              </View>
            )}
            <Text style={styles.note}>Only shared if you send it. Nothing is posted anywhere.</Text>
            <Pressable onPress={() => void share()} style={styles.btn} accessibilityRole="button">
              <Text style={styles.btnText}>Share my week</Text>
            </Pressable>
            <Pressable onPress={close} style={styles.later} accessibilityRole="button">
              <Text style={styles.laterText}>Not now</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
    sheet: {
      maxHeight: '92%',
      backgroundColor: theme.colors.cardBg,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
    },
    content: { paddingTop: 20, paddingHorizontal: 20, paddingBottom: 40, alignItems: 'center' },
    toggle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      alignSelf: 'stretch',
      marginTop: 14,
    },
    toggleText: { fontSize: 14, color: theme.colors.textPrimary },
    note: { fontSize: 12, color: theme.colors.textMuted, marginTop: 12, textAlign: 'center' },
    btn: {
      alignSelf: 'stretch',
      marginTop: 14,
      paddingVertical: 15,
      alignItems: 'center',
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
    },
    btnText: { color: theme.colors.buttonPrimaryText, fontSize: 15, fontWeight: '600' },
    later: { marginTop: 12, padding: 6 },
    laterText: { color: theme.colors.textMuted, fontSize: 13 },
  });

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY, REASON_LABEL } from '../../constants/marksCopy';
import type { LostReason } from '../../types/marks';
import { FIXED_SCALE, MText } from './ui';

/** One topic or question that lost marks. */
export type LostLine = {
  key: string;
  name: string;
  /** Said by VoiceOver, and shown after the name: "Trigonometry". */
  on?: string;
  reason?: LostReason;
  lost: number;
  canAdd: boolean;
};

type Props = {
  lines: LostLine[];
  /** The one whose reasons show below. */
  active: string | null;
  onActive: (key: string) => void;
  /** Left out when there is nothing to share out. */
  onStep?: (key: string, by: 1 | -1) => void;
};

/** One line each, so none scrolls out of sight: "Trigonometry · Silly mistake   missed − 4 +". */
export default function LostLines({ lines, active, onActive, onStep }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <>
      {lines.map((l) => {
        const on = l.key === active && lines.length > 1;
        const detail = [l.reason && REASON_LABEL[l.reason], l.on].filter(Boolean).join(' · ');
        return (
          <View key={l.key} style={styles.line}>
            <Pressable
              onPress={() => onActive(l.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={COPY.showReasonA11y([l.name, detail].filter(Boolean).join(', '))}
              style={[styles.names, on && { borderLeftColor: c.textPrimary }]}
            >
              <MText bold numberOfLines={1} style={styles.name}>
                {l.name}
              </MText>
              {!!detail && (
                <MText tone="secondary" numberOfLines={1} style={styles.detail}>
                  {detail}
                </MText>
              )}
            </Pressable>
            {onStep && (
              <Stepper
                value={l.lost}
                what={l.name}
                canAdd={l.canAdd}
                onStep={(by) => onStep(l.key, by)}
              />
            )}
          </View>
        );
      })}
    </>
  );
}

function Stepper({
  value,
  what,
  canAdd,
  onStep,
}: {
  value: number;
  what: string;
  canAdd: boolean;
  onStep: (by: 1 | -1) => void;
}) {
  const { theme } = useTheme();
  const button = (by: 1 | -1, enabled: boolean) => (
    <Pressable
      onPress={() => onStep(by)}
      disabled={!enabled}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={by > 0 ? COPY.lostMore(what) : COPY.lostLess(what)}
      accessibilityState={{ disabled: !enabled }}
      style={[
        styles.step,
        { borderColor: theme.colors.textSecondary, borderRadius: theme.radii.input },
        !enabled && styles.off,
      ]}
    >
      <MText bold maxFontSizeMultiplier={FIXED_SCALE} style={styles.stepText}>
        {by > 0 ? '+' : '−'}
      </MText>
    </Pressable>
  );
  return (
    <View style={styles.stepper}>
      <MText tone="secondary" maxFontSizeMultiplier={FIXED_SCALE} style={styles.lost}>
        {COPY.lost}
      </MText>
      {button(-1, value > 0)}
      <MText
        bold
        maxFontSizeMultiplier={FIXED_SCALE}
        accessibilityLabel={COPY.lostA11y(what, value)}
        style={styles.lostValue}
      >
        {value}
      </MText>
      {button(1, canAdd)}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, marginTop: 2 },
  names: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
    paddingLeft: 8,
  },
  name: { fontSize: 15, lineHeight: 20 },
  detail: { fontSize: 13, lineHeight: 17 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  step: { width: 40, height: 40, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 18 },
  off: { opacity: 0.35 },
  lost: { fontSize: 13 },
  lostValue: { fontSize: 16, minWidth: 22, textAlign: 'center' },
});

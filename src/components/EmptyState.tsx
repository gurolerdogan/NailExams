import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../context/ThemeContext';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

type Props = {
  icon: IoniconName;
  title: string;
  body: string;
  cta?: string;
  onCta?: () => void;
};

export default function EmptyState({ icon, title, body, cta, onCta }: Props) {
  const { theme } = useTheme();
  return (
    <View style={styles.container}>
      <View style={[styles.iconWrap, { backgroundColor: theme.colors.cardBg }]}>
        <Ionicons name={icon} size={42} color={theme.colors.textMuted} />
      </View>
      <Text style={[styles.title, { color: theme.colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.body, { color: theme.colors.textSecondary }]}>{body}</Text>
      {cta && onCta && (
        <Pressable
          style={[styles.btn, { backgroundColor: theme.colors.buttonPrimaryBg }]}
          onPress={onCta}
          accessibilityRole="button"
        >
          <Text style={[styles.btnText, { color: theme.colors.buttonPrimaryText }]}>{cta}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 48,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 6,
    textAlign: 'center',
  },
  body: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  btn: {
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 22,
  },
  btnText: {
    fontSize: 13,
    fontWeight: '600',
  },
});

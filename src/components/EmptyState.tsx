import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from './ui/Text';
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
        <Ionicons name={icon} size={42} color={theme.colors.accent} />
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
    width: 84,
    height: 84,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '800', marginBottom: 6, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 21, textAlign: 'center', marginBottom: 20 },
  btn: { borderRadius: 18, paddingVertical: 15, paddingHorizontal: 26 },
  btnText: { fontSize: 16, fontWeight: '700' },
});

import React from 'react';
import { Pressable, StyleSheet, type ViewStyle } from 'react-native';

import { Text } from './ui/Text';
import { useTheme } from '../context/ThemeContext';

type Props = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  style?: ViewStyle;
};

export default function PrimaryButton({ title, onPress, disabled, style }: Props) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={[
        styles.button,
        { backgroundColor: theme.colors.buttonPrimaryBg, borderRadius: theme.radii.button },
        disabled && styles.disabled,
        style,
      ]}
    >
      <Text style={[styles.text, { color: theme.colors.buttonPrimaryText }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingVertical: 16, paddingHorizontal: 22, alignItems: 'center' },
  disabled: { opacity: 0.45 },
  text: { fontSize: 16, fontWeight: '700' },
});

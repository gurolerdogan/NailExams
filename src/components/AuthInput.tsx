import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from './ui/Text';
import { defaultTheme } from '../themes';

type Props = {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
};

export default function AuthInput({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize = 'none',
}: Props) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.textMuted}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        style={styles.input}
      />
    </View>
  );
}

const c = defaultTheme.colors;
const styles = StyleSheet.create({
  wrap: { marginBottom: 14 },
  label: { marginBottom: 7, fontSize: 15, fontWeight: '600', color: c.textPrimary },
  input: {
    backgroundColor: c.inputBg,
    borderColor: c.inputBorder,
    color: c.inputText,
    borderWidth: 1,
    borderRadius: defaultTheme.radii.input,
    paddingHorizontal: 16,
    paddingVertical: 15,
    fontSize: 16,
  },
});

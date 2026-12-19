import React from 'react';
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
} from 'react-native';

import { FONT } from '../../themes/default';

/**
 * Text in the app's font. Import Text and TextInput from here, never from react-native: the font is
 * built into the app (app.config.ts, expo-font), and iOS picks the right file from `fontWeight`.
 * A style that names its own fontFamily still wins.
 */
export type Text = RNText;
export function Text({ style, ...rest }: TextProps & { ref?: React.Ref<RNText> }) {
  return <RNText {...rest} style={[styles.base, style]} />;
}

export type TextInput = RNTextInput;
export function TextInput({ style, ...rest }: TextInputProps & { ref?: React.Ref<RNTextInput> }) {
  return <RNTextInput {...rest} style={[styles.base, style]} />;
}

const styles = StyleSheet.create({ base: { fontFamily: FONT } });

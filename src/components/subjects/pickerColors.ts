import type { Theme } from '../../themes';

/** Colours the subject picker needs. Onboarding is always light (#FFFFFF); Edit subjects follows the theme. */
export type PickerColors = {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  inputBg: string;
  inputText: string;
  accent: string;
  accentText: string;
};

export const ONBOARDING_PICKER_COLORS: PickerColors = {
  bg: '#FFFFFF',
  surface: '#FFFFFF',
  text: '#1C1C1E',
  muted: '#888888',
  border: '#E5E5EA',
  inputBg: '#F4F4F6',
  inputText: '#1C1C1E',
  accent: '#1C1C1E',
  accentText: '#FFFFFF',
};

export function pickerColorsFromTheme(theme: Theme): PickerColors {
  const c = theme.colors;
  return {
    bg: c.screenBg,
    surface: c.cardBg,
    text: c.textPrimary,
    muted: c.textMuted,
    border: c.cardBorder,
    inputBg: c.inputBg,
    inputText: c.inputText,
    accent: c.buttonPrimaryBg,
    accentText: c.buttonPrimaryText,
  };
}

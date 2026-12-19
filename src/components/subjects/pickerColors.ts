import { defaultTheme } from '../../themes';
import type { Theme } from '../../themes';

/** Colours the subject picker needs (onboarding step 2 and Edit subjects). */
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

export function pickerColorsFromTheme(theme: Theme): PickerColors {
  const c = theme.colors;
  return {
    bg: c.screenBg,
    surface: c.sheetBg,
    text: c.textPrimary,
    muted: c.textSecondary,
    border: c.cardBorder,
    inputBg: c.inputBg,
    inputText: c.inputText,
    accent: c.buttonPrimaryBg,
    accentText: c.buttonPrimaryText,
  };
}

export const ONBOARDING_PICKER_COLORS = pickerColorsFromTheme(defaultTheme);

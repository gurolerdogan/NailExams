import type { Theme } from './types';

/**
 * The one look (2.0 build 13): white screens, soft grey-green cards, near-black ink. Strong colour is
 * kept for data (the five bars) and for the glow at the top of a screen (components/ui/Glow.tsx).
 */
export const INK = '#14201B';
export const FONT = 'Figtree';

export const defaultTheme: Theme = {
  id: 'default',
  colors: {
    screenBg: '#FFFFFF',
    cardBg: '#F5F7F2',
    cardBorder: '#E6EBE1',
    sheetBg: '#FFFFFF',
    textPrimary: INK,
    textSecondary: '#45524B',
    /** Still 4.5:1 on white and on a card. */
    textMuted: '#66726A',
    accent: '#0E6B4E',
    accentSecondary: '#1D9E75',
    buttonPrimaryBg: INK,
    buttonPrimaryText: '#FFFFFF',
    tabBarBg: '#FFFFFF',
    tabBarBorderTop: '#E9EDE5',
    tabBarActiveTint: INK,
    tabBarInactiveTint: '#66726A',
    inputBg: '#F5F7F2',
    inputBorder: '#DFE6D9',
    inputText: INK,
    profileCardBg: INK,
    profileCardText: '#FFFFFF',
    profileCardMeta: '#C3CEC7',
    profileBadgeBg: '#2B3A33',
    profileBadgeText: '#BFE7D5',
    headerBg: '#FFFFFF',
    headerText: INK,
    headerBorderBottom: 'transparent',
    headerBackBg: '#F1F4ED',
    headerBackIcon: INK,
    sectionLabel: '#45524B',
    divider: '#E6EBE1',
    pillSwitcherBg: '#E6EBE1',
    pillActiveBg: '#FFFFFF',
    pillActiveText: INK,
    pillInactiveText: '#45524B',
  },
  fonts: {
    heading: FONT,
    body: FONT,
    headingWeight: '800',
    bodyWeight: '500',
    letterSpacingHeading: -0.5,
  },
  radii: { card: 20, button: 18, input: 14, tile: 22, pill: 22 },
};

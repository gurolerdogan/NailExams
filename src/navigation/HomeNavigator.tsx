import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import HomeScreen from '../screens/HomeScreen';
import ExamDetailScreen from '../screens/ExamDetailScreen';
import { useTheme } from '../context/ThemeContext';

export type HomeStackParamList = {
  /** weeklyCard: a nonce (Date.now()) that opens the weekly card, e.g. from the Sunday notification. */
  HomeMain: { weeklyCard?: number } | undefined;
  /** 2.0: one exam paper (paperId 'all' = the "Whole subject" bar). */
  ExamDetail: { subjectId: string; paperId: string };
};

const Stack = createNativeStackNavigator<HomeStackParamList>();

/**
 * The tab's own header is off (TabNavigator) so this stack owns the header: "Ready" on Home and a
 * back button on Exam detail, without a double header.
 */
export default function HomeNavigator() {
  const { theme } = useTheme();
  return (
    <Stack.Navigator
      screenOptions={{
        headerTitleAlign: 'center',
        headerStyle: { backgroundColor: theme.colors.screenBg },
        headerTintColor: theme.colors.textPrimary,
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="HomeMain" component={HomeScreen} options={{ title: 'Ready' }} />
      <Stack.Screen
        name="ExamDetail"
        component={ExamDetailScreen}
        options={{ title: '', headerBackTitle: 'Ready' }}
      />
    </Stack.Navigator>
  );
}

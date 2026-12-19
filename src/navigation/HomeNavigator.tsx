import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import HomeScreen from '../screens/HomeScreen';
import ExamDetailScreen from '../screens/ExamDetailScreen';

export type HomeStackParamList = {
  /** weeklyCard: a nonce (Date.now()) that opens the weekly card, e.g. from the Sunday notification. */
  HomeMain: { weeklyCard?: number } | undefined;
  /** 2.0: one exam paper (paperId 'all' = the "Whole subject" bar). */
  ExamDetail: { subjectId: string; paperId: string };
};

const Stack = createNativeStackNavigator<HomeStackParamList>();

/** Both screens draw their own top (components/ui/Screen.tsx), so the glow reaches the status bar. */
export default function HomeNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HomeMain" component={HomeScreen} />
      <Stack.Screen name="ExamDetail" component={ExamDetailScreen} />
    </Stack.Navigator>
  );
}

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import PracticeScreen from '../screens/PracticeScreen';
import SessionScreen from '../screens/SessionScreen';
import BlurtsScreen from '../screens/BlurtsScreen';

/**
 * Topic session: 'blurt' (default) opens on the blurt page, 'rate' on "how does it feel".
 * Timed paper: only the countdown, then the log sheet for that paper. Nothing starts by itself.
 */
export type SessionParams =
  | { mode?: 'blurt' | 'rate'; topicId: string; subjectId: string; returnTo?: 'Plan' | 'Home' }
  | {
      mode: 'timed';
      subjectId: string;
      paperId: string;
      /** 'YYYY-MM': prefilled in the log afterwards. */
      series?: string;
      /** Sitting one without a year; goes to the log instead of a series. */
      source?: 'specimen' | 'mock';
      /** Only part of the paper ("Last 3 questions, 25 min"); logged as questions, not a whole paper. */
      minutes?: number;
      /** Carry on a countdown that was running when the app was closed: it ends then (ms). */
      endsAt?: number;
      returnTo?: 'Plan' | 'Home';
    };

export type PracticeStackParamList = {
  PracticeHome: { subjectId?: string } | undefined;
  Session: SessionParams;
  /** Blurt pages: all subjects (no params), one subject pack, or one topic's history. */
  Blurts: { subjectId?: string; topicId?: string } | undefined;
};

const Stack = createNativeStackNavigator<PracticeStackParamList>();

export default function PracticeNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="PracticeHome"
        component={PracticeScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Session"
        component={SessionScreen}
        // A stray back swipe would lose a running paper: it has its own way out.
        options={({ route }) => ({
          headerShown: false,
          gestureEnabled: route.params?.mode !== 'timed',
        })}
      />
      <Stack.Screen name="Blurts" component={BlurtsScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}

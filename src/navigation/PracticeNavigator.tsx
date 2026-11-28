import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import PracticeScreen from '../screens/PracticeScreen';
import SessionScreen from '../screens/SessionScreen';
import BlurtsScreen from '../screens/BlurtsScreen';

export type PracticeStackParamList = {
  PracticeHome: { subjectId?: string } | undefined;
  Session: { topicId: string; subjectId: string; returnTo?: 'Plan' | 'Home' };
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
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Blurts"
        component={BlurtsScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

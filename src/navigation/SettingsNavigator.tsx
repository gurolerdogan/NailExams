import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import SettingsScreen from '../screens/SettingsScreen';
import EditSubjectsScreen from '../screens/EditSubjectsScreen';
import LogsScreen from '../screens/LogsScreen';
import PlanSettingsScreen from '../screens/PlanSettingsScreen';
import ThemeSelectorScreen from '../screens/ThemeSelectorScreen';
import PaywallScreen from '../screens/PaywallScreen';
import AnalyticsScreen from '../screens/AnalyticsScreen';
import ExamDatesScreen from '../screens/ExamDatesScreen';
import ChoosePlanScreen from '../screens/ChoosePlanScreen';
import BadgesScreen from '../screens/BadgesScreen';
import { useTheme } from '../context/ThemeContext';

export type SettingsStackParamList = {
  SettingsHome: undefined;
  EditSubjects: undefined;
  Logs: undefined;
  PlanSettings: undefined;
  ThemeSelector: undefined;
  Paywall: undefined;
  Analytics: undefined;
  /** From Exam detail ("Edit exam date"): opens that paper's date picker straight away. */
  ExamDates:
    | { subjectId?: string; paperId?: string; fromExamDetail?: boolean; nonce?: number }
    | undefined;
  ChoosePlan: undefined;
  Badges: undefined;
};

const Stack = createNativeStackNavigator<SettingsStackParamList>();

export function BackButton({
  onPress,
  bg,
  icon,
}: {
  onPress: () => void;
  bg: string;
  icon: string;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.backBtn, { backgroundColor: bg }]} hitSlop={8}>
      <Ionicons name="chevron-back" size={20} color={icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default function SettingsNavigator() {
  const { theme } = useTheme();

  return (
    <Stack.Navigator
      screenOptions={({ navigation }) => ({
        headerTitleAlign: 'center',
        headerBackVisible: false,
        headerLeft: () => (
          <BackButton
            onPress={() => {
              // If SettingsHome is not in the stack (e.g. navigated here from
              // another tab), go back to SettingsHome explicitly rather than
              // exiting the Settings tab entirely.
              if (navigation.canGoBack()) {
                navigation.goBack();
              } else {
                navigation.navigate('SettingsHome');
              }
            }}
            bg={theme.colors.headerBackBg}
            icon={theme.colors.headerBackIcon}
          />
        ),
        headerTitleStyle: {
          fontSize: 16,
          fontWeight: '600',
          color: theme.colors.headerText,
          fontFamily: theme.fonts.body,
        },
        headerShadowVisible: theme.colors.headerBorderBottom !== 'transparent',
        headerStyle: { backgroundColor: theme.colors.headerBg },
      })}
    >
      <Stack.Screen
        name="SettingsHome"
        component={SettingsScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="EditSubjects"
        component={EditSubjectsScreen}
        options={{ title: 'Edit subjects' }}
      />
      <Stack.Screen
        name="PlanSettings"
        component={PlanSettingsScreen}
        options={{ title: 'Minutes and study days' }}
      />
      <Stack.Screen
        name="ThemeSelector"
        component={ThemeSelectorScreen}
        options={{ title: 'Theme' }}
      />
      <Stack.Screen name="Logs" component={LogsScreen} options={{ title: 'Logs' }} />
      <Stack.Screen
        name="Paywall"
        component={PaywallScreen}
        options={{ title: 'NailExams Plus' }}
      />
      <Stack.Screen name="Analytics" component={AnalyticsScreen} options={{ title: 'Analytics' }} />
      <Stack.Screen
        name="ExamDates"
        component={ExamDatesScreen}
        options={{ title: 'Exam dates' }}
      />
      <Stack.Screen
        name="ChoosePlan"
        component={ChoosePlanScreen}
        options={{ title: 'Choose a Plan' }}
      />
      <Stack.Screen name="Badges" component={BadgesScreen} options={{ title: 'Your Badges' }} />
    </Stack.Navigator>
  );
}

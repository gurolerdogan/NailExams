import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import HomeNavigator from './HomeNavigator';
import type { HomeStackParamList } from './HomeNavigator';
import PracticeNavigator from './PracticeNavigator';
import type { PracticeStackParamList } from './PracticeNavigator';
import PlanScreen from '../screens/PlanScreen';
import SettingsNavigator from './SettingsNavigator';
import type { SettingsStackParamList } from './SettingsNavigator';
import { useTheme } from '../context/ThemeContext';

export type AppTabParamList = {
  Home: NavigatorScreenParams<HomeStackParamList> | undefined;
  Practice: NavigatorScreenParams<PracticeStackParamList> | undefined;
  Plan: undefined;
  Settings: NavigatorScreenParams<SettingsStackParamList> | undefined;
};

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<
  keyof AppTabParamList,
  { focused: IoniconName; outline: IoniconName }
> = {
  Home:     { focused: 'speedometer',      outline: 'speedometer-outline' },
  Practice: { focused: 'library',          outline: 'library-outline' },
  Plan:     { focused: 'calendar',         outline: 'calendar-outline' },
  Settings: { focused: 'settings',         outline: 'settings-outline' },
};

const Tab = createBottomTabNavigator<AppTabParamList>();

export default function TabNavigator() {
  const { theme } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: true,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: theme.colors.tabBarActiveTint,
        tabBarInactiveTintColor: theme.colors.tabBarInactiveTint,
        tabBarStyle: {
          backgroundColor: theme.colors.tabBarBg,
          borderTopColor: theme.colors.tabBarBorderTop,
          borderTopWidth: 0.5,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: theme.fonts.bodyWeight,
          fontFamily: theme.fonts.body,
        },
        tabBarIcon: ({ focused, color, size }) => {
          const icons = TAB_ICONS[route.name as keyof AppTabParamList];
          return (
            <Ionicons
              name={focused ? icons.focused : icons.outline}
              size={size}
              color={color}
            />
          );
        },
      })}
    >
      {/* 2.0 tabs: Ready · Plan · Subjects · Settings. Route names stay Home/Practice so every
          existing navigate() call and notification deep link keeps working; only labels change. */}
      <Tab.Screen name="Home" component={HomeNavigator} options={{ title: 'Ready', headerShown: false }} />
      <Tab.Screen name="Plan" component={PlanScreen} />
      <Tab.Screen
        name="Practice"
        component={PracticeNavigator}
        options={({ route }) => ({
          title: 'Subjects',
          tabBarStyle: getFocusedRouteNameFromRoute(route) === 'Session'
            ? { display: 'none' }
            : {
                backgroundColor: theme.colors.tabBarBg,
                borderTopColor: theme.colors.tabBarBorderTop,
                borderTopWidth: 0.5,
              },
        })}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            navigation.navigate('Practice', { screen: 'PracticeHome' });
          },
        })}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsNavigator}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            // Always land on SettingsHome regardless of what was last on the stack
            navigation.navigate('Settings', { screen: 'SettingsHome' });
          },
        })}
      />
    </Tab.Navigator>
  );
}

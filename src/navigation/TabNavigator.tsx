import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { NavigatorScreenParams } from '@react-navigation/native';

import HomeNavigator from './HomeNavigator';
import type { HomeStackParamList } from './HomeNavigator';
import PracticeNavigator from './PracticeNavigator';
import type { PracticeStackParamList } from './PracticeNavigator';
import PlanScreen from '../screens/PlanScreen';
import SettingsNavigator from './SettingsNavigator';
import type { SettingsStackParamList } from './SettingsNavigator';
import TabBar from './TabBar';

export type AppTabParamList = {
  Home: NavigatorScreenParams<HomeStackParamList> | undefined;
  Practice: NavigatorScreenParams<PracticeStackParamList> | undefined;
  Plan: undefined;
  Settings: NavigatorScreenParams<SettingsStackParamList> | undefined;
};

const Tab = createBottomTabNavigator<AppTabParamList>();

export default function TabNavigator() {
  return (
    <Tab.Navigator tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      {/* 2.0 tabs: Ready · Today · Subjects · Settings. Route names stay Home/Plan/Practice so every
          existing navigate() call and notification deep link keeps working; only labels change. */}
      <Tab.Screen name="Home" component={HomeNavigator} options={{ title: 'Nail it' }} />
      <Tab.Screen name="Plan" component={PlanScreen} options={{ title: 'Today' }} />
      <Tab.Screen
        name="Practice"
        component={PracticeNavigator}
        options={{ title: 'Subjects' }}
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

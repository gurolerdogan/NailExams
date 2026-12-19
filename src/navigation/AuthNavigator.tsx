import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { defaultTheme } from '../themes';
import LoginScreen from '../screens/auth/LoginScreen';
import SignUpScreen from '../screens/auth/SignUpScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import PasswordResetConfirmationScreen from '../screens/auth/PasswordResetConfirmationScreen';

export type AuthStackParamList = {
  Login: undefined;
  SignUp: undefined;
  ForgotPassword: undefined;
  PasswordResetConfirmation: { email: string };
};

const Stack = createNativeStackNavigator<AuthStackParamList>();

export default function AuthNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        title: '',
        // The screens show their own title; the header is only the way back, over the glow.
        headerTransparent: true,
        headerShadowVisible: false,
        headerTintColor: defaultTheme.colors.textPrimary,
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="SignUp" component={SignUpScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="PasswordResetConfirmation" component={PasswordResetConfirmationScreen} />
    </Stack.Navigator>
  );
}

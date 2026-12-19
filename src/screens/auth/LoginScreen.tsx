import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Ionicons } from '@expo/vector-icons';

import Glow from '../../components/ui/Glow';
import StepBars from '../../components/ui/StepBars';
import { Text, TextInput } from '../../components/ui/Text';
import { signIn, signInWithGoogle, signInWithApple } from '../../services/auth/authService';
import { useFirebaseError } from '../../hooks/useFirebaseError';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { logEvent } from '../../services/logging/logEvent';
import { SOCIAL_AUTH_ENABLED } from '../../../App';
import { useTheme } from '../../context/ThemeContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const mapError = useFirebaseError();
  const { theme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const canSubmit = useMemo(
    () => email.trim().length > 3 && password.length >= 6 && !busy,
    [email, password, busy],
  );

  const onLogin = async () => {
    if (!canSubmit) return;
    try {
      setBusy(true);
      await signIn(email.trim(), password);
      await logEvent('login_success', {});
    } catch (e) {
      Alert.alert('Login failed', mapError(e));
    } finally {
      setBusy(false);
    }
  };

  const onGoogleSignIn = async () => {
    try {
      setBusy(true);
      await signInWithGoogle();
      await logEvent('google_login_success', {});
    } catch (e: any) {
      if (e.code !== 'SIGN_IN_CANCELLED') {
        Alert.alert('Google sign-in failed', `${e.code ?? ''}: ${e.message ?? mapError(e)}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const onAppleSignIn = async () => {
    try {
      setBusy(true);
      await signInWithApple();
      await logEvent('apple_login_success', {});
    } catch (e: any) {
      if (e.code !== 'ERR_REQUEST_CANCELED') {
        Alert.alert('Apple sign-in failed', mapError(e));
      }
    } finally {
      setBusy(false);
    }
  };

  const T = theme.colors;
  const R = theme.radii;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: T.screenBg }}>
      <Glow tone="growing" height={360} />
      <KeyboardAvoidingView
        style={styles.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.container}>
          <View style={styles.hero}>
            <StepBars percent={100} width={92} height={54} />
            <Text
              style={{
                fontSize: 36,
                lineHeight: 44,
                marginTop: 14,
                fontWeight: '800',
                color: T.textPrimary,
                letterSpacing: theme.fonts.letterSpacingHeading,
                fontFamily: theme.fonts.heading,
              }}
            >
              NailExams
            </Text>
            <Text style={{ fontSize: 16, color: T.textSecondary, marginTop: 4 }}>
              Revise smarter, not harder.
            </Text>
          </View>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: '600',
                  color: T.textPrimary,
                  marginBottom: 7,
                }}
              >
                Email
              </Text>
              <TextInput
                style={{
                  backgroundColor: T.inputBg,
                  borderRadius: R.input,
                  paddingHorizontal: 16,
                  paddingVertical: 15,
                  fontSize: 16,
                  color: T.inputText,
                  borderWidth: 1,
                  borderColor: T.inputBorder,
                }}
                value={email}
                onChangeText={setEmail}
                placeholder="name@example.com"
                placeholderTextColor={T.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!busy}
              />
            </View>

            <View style={styles.field}>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: '600',
                  color: T.textPrimary,
                  marginBottom: 7,
                }}
              >
                Password
              </Text>
              <TextInput
                style={{
                  backgroundColor: T.inputBg,
                  borderRadius: R.input,
                  paddingHorizontal: 16,
                  paddingVertical: 15,
                  fontSize: 16,
                  color: T.inputText,
                  borderWidth: 1,
                  borderColor: T.inputBorder,
                }}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={T.textMuted}
                secureTextEntry
                autoCapitalize="none"
                editable={!busy}
              />
            </View>

            <Pressable
              style={[
                {
                  backgroundColor: T.buttonPrimaryBg,
                  borderRadius: R.button,
                  paddingVertical: 16,
                  alignItems: 'center',
                  marginTop: 6,
                  marginBottom: 20,
                },
                !canSubmit && { opacity: 0.45 },
              ]}
              onPress={onLogin}
              disabled={!canSubmit}
            >
              <Text
                style={{
                  color: T.buttonPrimaryText,
                  fontSize: 16,
                  fontWeight: '700',
                }}
              >
                {busy ? 'Signing in…' : 'Sign in'}
              </Text>
            </Pressable>

            {SOCIAL_AUTH_ENABLED && (
              <>
                <View style={styles.dividerRow}>
                  <View style={[styles.dividerLine, { backgroundColor: T.divider }]} />
                  <Text style={{ fontSize: 12, color: T.textMuted, marginHorizontal: 10 }}>
                    or continue with
                  </Text>
                  <View style={[styles.dividerLine, { backgroundColor: T.divider }]} />
                </View>
                <View style={styles.socialRow}>
                  <Pressable
                    style={[
                      styles.socialBtn,
                      {
                        backgroundColor: T.cardBg,
                        borderColor: T.cardBorder,
                        borderRadius: R.input,
                      },
                      busy && { opacity: 0.45 },
                    ]}
                    onPress={onGoogleSignIn}
                    disabled={busy}
                  >
                    <Ionicons name="logo-google" size={18} color={T.textPrimary} />
                    <Text style={{ fontSize: 14, fontWeight: '500', color: T.textPrimary }}>
                      Google
                    </Text>
                  </Pressable>
                  {Platform.OS === 'ios' && (
                    <AppleAuthentication.AppleAuthenticationButton
                      buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                      cornerRadius={R.input}
                      style={styles.appleBtn}
                      onPress={onAppleSignIn}
                    />
                  )}
                </View>
              </>
            )}

            <View style={styles.links}>
              <Pressable onPress={() => !busy && navigation.navigate('ForgotPassword')}>
                <Text style={{ fontSize: 15, color: T.textSecondary }}>Forgot password?</Text>
              </Pressable>
              <Pressable onPress={() => !busy && navigation.navigate('SignUp')}>
                <Text style={{ fontSize: 15, color: T.accent, fontWeight: '600' }}>
                  Create account
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// Static layout — only structural, no color tokens
const staticStyles = StyleSheet.create({
  kav: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  hero: { marginBottom: 36 },
  form: { gap: 0 },
  field: { marginBottom: 14 },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  dividerLine: { flex: 1, height: 0.5 },
  socialRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  socialBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderWidth: 1,
  },
  appleBtn: { flex: 1, height: 50 },
  links: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});

// Alias so JSX doesn't change
const styles = staticStyles;

import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import Glow from '../../components/ui/Glow';
import { Text } from '../../components/ui/Text';
import AuthInput from '../../components/AuthInput';
import PrimaryButton from '../../components/PrimaryButton';
import { requestPasswordReset } from '../../services/auth/authService';
import { useFirebaseError } from '../../hooks/useFirebaseError';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';
import { logEvent } from '../../services/logging/logEvent';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export default function ForgotPasswordScreen({ navigation }: Props) {
  const mapError = useFirebaseError();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);

  const canSubmit = useMemo(() => email.trim().length > 3 && !busy, [email, busy]);

  const onReset = async () => {
    if (busy) return;
    try {
      setBusy(true);
      await requestPasswordReset(email);

      await logEvent('password_reset_requested', {}); // no email: logEvent forwards to PostHog
      navigation.replace('PasswordResetConfirmation', { email: email.trim() });
    } catch (e) {
      Alert.alert('Reset failed', mapError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Glow tone="growing" height={360} />
      <Text style={styles.title}>Reset your password</Text>

      <AuthInput
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="name@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <PrimaryButton
        title={busy ? 'Sending…' : 'Send reset email'}
        onPress={onReset}
        disabled={!canSubmit || busy}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontSize: 29,
    lineHeight: 35,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: '#14201B',
    marginBottom: 20,
  },
});

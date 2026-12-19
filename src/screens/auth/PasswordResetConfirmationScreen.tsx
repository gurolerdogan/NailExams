import React from 'react';
import { StyleSheet, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import Glow from '../../components/ui/Glow';
import { Text } from '../../components/ui/Text';
import PrimaryButton from '../../components/PrimaryButton';
import type { AuthStackParamList } from '../../navigation/AuthNavigator';

type Props = NativeStackScreenProps<AuthStackParamList, 'PasswordResetConfirmation'>;

export default function PasswordResetConfirmationScreen({ route, navigation }: Props) {
  const { email } = route.params;

  return (
    <View style={styles.container}>
      <Glow tone="ready" height={360} />
      <Text style={styles.title}>Check your email</Text>
      <Text style={styles.body}>We sent a password reset link to:</Text>
      <Text style={styles.email}>{email}</Text>

      <PrimaryButton title="Back to login" onPress={() => navigation.navigate('Login')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  title: {
    fontSize: 29,
    lineHeight: 35,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: '#14201B',
    marginBottom: 10,
  },
  body: { textAlign: 'center', fontSize: 16, color: '#45524B' },
  email: { marginTop: 6, marginBottom: 22, fontSize: 16, fontWeight: '700', color: '#14201B' },
});

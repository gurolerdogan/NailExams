import AsyncStorage from '@react-native-async-storage/async-storage';
import { getActiveUserId, scopedKey } from './userScope';

export async function setJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(scopedKey(key), JSON.stringify(value));
}

/** Several keys in one write, so they can't get out of step. `uid` = whose data it is. */
export async function setJsonTogether(
  values: [key: string, value: unknown][],
  uid: string | null,
): Promise<void> {
  await AsyncStorage.multiSet(values.map(([k, v]) => [scopedKey(k, uid), JSON.stringify(v)]));
}

export async function getJson<T>(
  key: string,
  fallback: T,
  uid: string | null = getActiveUserId(),
): Promise<T> {
  const raw = await AsyncStorage.getItem(scopedKey(key, uid));
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function removeKey(key: string): Promise<void> {
  await AsyncStorage.removeItem(scopedKey(key));
}

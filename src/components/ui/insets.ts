import { useContext } from 'react';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

/** Status bar height for screens that draw under it; 0 where there is no provider (tests). */
export function useTopInset(): number {
  return useContext(SafeAreaInsetsContext)?.top ?? 0;
}

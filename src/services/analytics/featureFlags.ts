import { useEffect, useState } from 'react';
import { getPostHog } from './posthog';

/**
 * Remote kill switch for "Prove it" blurting (2.0).
 *
 * FAIL-OPEN: blurt is ON unless PostHog explicitly returns `false` for `blurt_enabled`.
 * - Flags not loaded yet / offline / PostHog down / flag deleted → ON. Blurting is local-only,
 *   so a network failure must not make the feature flicker for a student revising offline.
 * - The SDK persists the last flags it received, so once a device has seen `false` it stays off
 *   across launches, even offline.
 * - Trade-off: a device that never reaches PostHog after the flag is turned off keeps blurt.
 * Evaluated by uid only: see posthog.ts (no person properties, no flag-called events).
 */
export const BLURT_FLAG = 'blurt_enabled';

export function resolveFlag(value: boolean | string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value === 'boolean') return value;
  return value !== 'false' && value !== 'off' && value !== 'control';
}

export function isBlurtEnabled(): boolean {
  try {
    return resolveFlag(getPostHog()?.getFeatureFlag(BLURT_FLAG), true);
  } catch {
    return true;
  }
}

/** Re-reads when PostHog delivers fresh flags. */
export function useBlurtEnabled(): boolean {
  const [enabled, setEnabled] = useState<boolean>(() => isBlurtEnabled());
  useEffect(() => {
    let unsub: (() => void) | undefined;
    try {
      unsub = getPostHog()?.onFeatureFlags(() => setEnabled(isBlurtEnabled()));
    } catch {
      // keep current value
    }
    return () => unsub?.();
  }, []);
  return enabled;
}

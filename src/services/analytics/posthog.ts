import Constants from 'expo-constants';
import PostHog from 'posthog-react-native';

/**
 * PostHog analytics singleton.
 *
 * To activate: replace POSTHOG_API_KEY with your project API key from
 * app.posthog.com → Project Settings → Project API key.
 * The host below is PostHog Cloud EU; change to https://app.posthog.com for US.
 *
 * Until a real key is provided, all calls are no-ops (PostHog silently drops
 * events when the key is the placeholder value).
 */
const POSTHOG_API_KEY = 'phc_m285kK8UJNUz9wKeY6mpZG8FEPHpJuuABP9GLUmfmdYA';
const POSTHOG_HOST = 'https://us.i.posthog.com';

let _client: PostHog | null = null;

/** Staging (qa-simulator) builds never send analytics: QA runs must not pollute production data. */
const IS_STAGING =
  (Constants.expoConfig?.extra as { appEnv?: string } | undefined)?.appEnv === 'staging';

export function getPostHog(): PostHog | null {
  if (IS_STAGING) return null;
  if (!_client) {
    _client = new PostHog(POSTHOG_API_KEY, {
      host: POSTHOG_HOST,
      flushAt: __DEV__ ? 1 : 20,
      flushInterval: __DEV__ ? 100 : 30_000,
      // Flags (2.0: `blurt_enabled` kill switch) load only after identify(uid), never for the
      // anonymous id, and with NO person properties: evaluated by uid only (users are minors).
      preloadFeatureFlags: false,
      setDefaultPersonProperties: false,
      // Don't emit a $feature_flag_called event for every flag read.
      sendFeatureFlagEvent: false,
    });
    if (__DEV__) watchFlagHealth(_client);
  }
  return _client;
}

/**
 * Dev-only visibility for the `blurt_enabled` kill switch. An old note said flags were disabled
 * "to avoid a 401 on every init"; with fail-open, a 401 would make the kill switch silently do
 * nothing. Checked 2026-11-29: POST us.i.posthog.com/flags/?v=2 with this key returns 200.
 * If that ever regresses, this prints it in Metro logs instead of failing silently.
 */
export function describeFlagError(err: unknown): string | null {
  const status = (err as { status?: unknown } | null)?.status;
  const msg = err instanceof Error ? err.message : String(err);
  if (typeof status === 'number' && status === 401) {
    return `PostHog 401 (unauthorised): feature flags can't load, so the blurt_enabled kill switch does nothing (blurt stays ON). Check the project API key.`;
  }
  if (typeof status === 'number') return `PostHog HTTP ${status}: ${msg}`;
  return /flags/i.test(msg) ? `PostHog flags request failed: ${msg}` : null;
}

function watchFlagHealth(client: PostHog): void {
  try {
    client.on('error', (err: unknown) => {
      const line = describeFlagError(err);
      if (line) console.warn(`[NailExams] ${line}`);
    });
    client.onFeatureFlags((flags) => {
      console.log('[NailExams] PostHog flags loaded', {
        blurt_enabled: flags?.blurt_enabled ?? '(not set → ON)',
      });
    });
  } catch {
    /* dev logging only */
  }
}

// uid only — users are minors (14–18); never send email or other PII to analytics.
export function identifyUser(uid: string): void {
  const ph = getPostHog();
  if (!ph) return;
  if (ph.getDistinctId() === uid) {
    // Same user as last launch: identify() won't refetch flags, so refresh them once here.
    ph.reloadFeatureFlags();
  } else {
    ph.identify(uid); // reloads flags for the new distinct id
  }
}

export function resetAnalyticsUser(): void {
  const ph = getPostHog();
  if (!ph) return;
  ph.reset();
}

export function capture(event: string, properties?: Record<string, any>): void {
  const ph = getPostHog();
  if (!ph) return;
  ph.capture(event, properties);
}

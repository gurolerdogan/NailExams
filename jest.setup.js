/* global jest */
// Never let a test construct the real PostHog client: it would POST to production PostHog with
// the live project key (notificationService → isBlurtEnabled → getPostHog). Tests that need
// specific flag values mock '../analytics/posthog' themselves.
jest.mock('posthog-react-native', () => {
  return jest.fn().mockImplementation(() => ({
    capture: jest.fn(),
    identify: jest.fn(),
    reset: jest.fn(),
    getDistinctId: jest.fn(() => 'test'),
    getFeatureFlag: jest.fn(() => undefined),
    reloadFeatureFlags: jest.fn(),
    onFeatureFlags: jest.fn(() => () => {}),
    on: jest.fn(() => () => {}),
  }));
});

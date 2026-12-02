import { describeFlagError } from '../posthog';

it('a 401 says the kill switch is dead, loudly', () => {
  const line = describeFlagError(
    Object.assign(new Error('HTTP error while fetching PostHog: status=401'), { status: 401 }),
  );
  expect(line).toMatch(/401/);
  expect(line).toMatch(/kill switch/);
});

it('other HTTP errors and flag network errors are reported; unrelated noise is not', () => {
  expect(describeFlagError({ status: 500 })).toMatch(/HTTP 500/);
  expect(describeFlagError(new Error('flags request timed out'))).toMatch(/flags request failed/);
  expect(describeFlagError(new Error('something else'))).toBeNull();
});

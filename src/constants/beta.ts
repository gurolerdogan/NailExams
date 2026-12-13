/**
 * The one switch for the mark bank beta (2.0). While it is on:
 * - everything is free (`usePlus().isPlus` is always true);
 * - upgrade promos, the paywall entry points, Analytics (a chart of old ratings), badges and the
 *   old share cards are hidden. Their data is kept, so turning this off brings them all back.
 */
export const BETA_ALL_FREE: boolean = true;

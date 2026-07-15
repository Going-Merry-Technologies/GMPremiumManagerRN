/**
 * Paywall placement identifiers.
 * These should match the placements configured in Adapty dashboard.
 */
export enum Placements {
  Onboarding = 'onboarding',
  OnLaunch = 'onLaunch',
}

/**
 * All placement values for fetching all paywalls at once.
 */
export const ALL_PLACEMENTS = Object.values(Placements);

import type {
  AdaptyPaywall,
  AdaptyPaywallProduct,
  AdaptyProfile,
} from 'react-native-adapty';

/**
 * Configuration for GMPremiumManager SDK
 */
export interface GMPremiumConfig {
  apiKey: string;
  customerUserId?: string;
}

/**
 * Cached paywall model with products and remote config
 */
export interface PremiumManagerModel {
  paywall: AdaptyPaywall;
  products: AdaptyPaywallProduct[];
  remoteConfig?: Record<string, unknown>;
  hasViewConfiguration: boolean;
}

/**
 * Events emitted by GMPremiumManager
 */
export type PremiumEvent =
  | { type: 'activated' }
  | { type: 'paywalls_fetched'; count: number }
  | { type: 'purchase_started'; product: AdaptyPaywallProduct }
  | { type: 'purchase_completed'; product: AdaptyPaywallProduct }
  | { type: 'purchase_failed'; error: Error }
  | { type: 'purchase_cancelled' }
  | { type: 'restore_started' }
  | { type: 'restore_completed' }
  | { type: 'restore_failed'; error: Error }
  | { type: 'premium_state_changed'; isPremium: boolean; previousValue: boolean }
  | { type: 'profile_updated'; profile: AdaptyProfile };

/**
 * Access level identifiers
 */
export const ACCESS_LEVELS = {
  PREMIUM: 'premium',
  PREMIUM_PLUS: 'premium-plus',
} as const;

export type AccessLevel = (typeof ACCESS_LEVELS)[keyof typeof ACCESS_LEVELS];

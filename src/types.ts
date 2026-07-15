import type {
  AdaptyFlow,
  AdaptyPaywallProduct,
  AdaptyProfile,
  AdaptyProfileAccessLevel,
  AdaptyRemoteConfig,
} from 'react-native-adapty';

/**
 * Configuration for GMPremiumManager SDK.
 * Matches PremiumManager.init() from the native SDK.
 */
export interface GMPremiumConfig {
  apiKey: string;
  customerUserId?: string;
  observerMode?: boolean;
  idfaCollectionDisabled?: boolean;
  ipAddressCollectionDisabled?: boolean;
  appInstanceId?: string;
}

/**
 * Cached flow model with products and remote config.
 * Matches PremiumManagerModel from the native SDK.
 */
export interface PremiumManagerModel {
  flow: AdaptyFlow;
  products: AdaptyPaywallProduct[];
  rcConfigs: AdaptyRemoteConfig[];
  rcConfig: AdaptyRemoteConfig | null;
  locale: string | null;
  isPaywallBuilderEnabled: boolean;
}

/**
 * Access levels dictionary type.
 * Matches [String: AdaptyProfile.AccessLevel] from native SDK.
 */
export type AccessLevelsDict = Record<string, AdaptyProfileAccessLevel>;

/**
 * Events emitted by GMPremiumManager.
 * Matches PremiumManager.Events from the native SDK.
 */
export type PremiumEvent =
  // Activation events
  | { type: 'adapty_activated' }
  | { type: 'activation_error'; error: Error }
  // Paywall events
  | { type: 'paywalls_fetched'; paywalls: Map<string, PremiumManagerModel> }
  // Profile events
  | { type: 'profile_loaded'; profile: AdaptyProfile }
  | { type: 'profile_updated'; profile: AdaptyProfile }
  // Purchase events
  | { type: 'purchase_started'; product: AdaptyPaywallProduct }
  | {
      type: 'purchase_completed';
      product: AdaptyPaywallProduct;
      isPremium: boolean;
    }
  | { type: 'purchase_failed'; error: Error }
  | { type: 'purchase_cancelled'; product: AdaptyPaywallProduct }
  // Restore events
  | { type: 'restore_started' }
  | { type: 'restore_completed' }
  | { type: 'restore_failed'; error: Error }
  | { type: 'no_restore_available' }
  // Premium state events
  | {
      type: 'premium_state_changed';
      oldValue: boolean;
      newValue: boolean;
    };

/**
 * Access level identifiers.
 */
export const ACCESS_LEVELS = {
  PREMIUM: 'premium',
  PREMIUM_PLUS: 'premium-plus',
} as const;

export type AccessLevel = (typeof ACCESS_LEVELS)[keyof typeof ACCESS_LEVELS];

/**
 * Error types matching PremiumManagerError from native SDK.
 */
export enum PremiumManagerError {
  NoRestore = 'NO_RESTORE',
  PaywallFetchingError = 'PAYWALL_FETCHING_ERROR',
  AlreadyActivated = 'ALREADY_ACTIVATED',
  UserCancelledPurchase = 'USER_CANCELLED_PURCHASE',
}

export const PremiumManagerErrorMessages: Record<PremiumManagerError, string> =
  {
    [PremiumManagerError.NoRestore]: 'You have no subscription previously.',
    [PremiumManagerError.PaywallFetchingError]:
      'Something went wrong while fetching paywalls. Please try again.',
    [PremiumManagerError.AlreadyActivated]: 'Adapty is activated already.',
    [PremiumManagerError.UserCancelledPurchase]: 'User cancelled the purchase.',
  };

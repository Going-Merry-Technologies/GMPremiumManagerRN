// Service
export { premiumService } from './premiumService';

// Placements
export { Placements, ALL_PLACEMENTS } from './placements';

// Hooks
export {
  usePremiumEngine,
  usePremiumStatus,
  useIsPremium,
  useHasAccessLevel,
  useAccessLevels,
  usePaywall,
  usePaywalls,
  usePurchase,
  useRestorePurchases,
  useSubscriptionGate,
  useAccessLevelGate,
  usePremiumEvents,
  useProfile,
  useIsActivated,
} from './hooks';

// Types
export type {
  GMPremiumConfig,
  PremiumManagerModel,
  PremiumEvent,
  AccessLevel,
  AccessLevelsDict,
} from './types';
export { ACCESS_LEVELS, PremiumManagerError, PremiumManagerErrorMessages } from './types';

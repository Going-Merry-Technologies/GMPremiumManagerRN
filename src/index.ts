// Service
export { premiumService } from './premiumService';

// Placements
export { Placements, ALL_PLACEMENTS } from './placements';

// Hooks
export {
  usePremiumEngine,
  usePremiumStatus,
  useIsPremium,
  usePaywall,
  usePurchase,
  useRestorePurchases,
  useSubscriptionGate,
  usePremiumEvents,
} from './hooks';

// Types
export type {
  GMPremiumConfig,
  PremiumManagerModel,
  PremiumEvent,
  AccessLevel,
} from './types';
export { ACCESS_LEVELS } from './types';

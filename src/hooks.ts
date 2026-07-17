import { useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AdaptyPaywallProduct, AdaptyProfile } from 'react-native-adapty';
import { premiumService } from './premiumService';
import type {
  GMPremiumConfig,
  PremiumManagerModel,
  PremiumEvent,
  AccessLevelsDict,
} from './types';
import { ALL_PLACEMENTS, Placements } from './placements';

/**
 * Engine hook - Initializes Adapty SDK on app boot.
 * Should be called once in the root layout.
 */
export function usePremiumEngine(
  config: GMPremiumConfig | null,
  locale?: string | null,
): void {
  const booted = useRef(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (booted.current || !config) return;
    booted.current = true;

    (async () => {
      try {
        // Skip activation if already activated (e.g., after hot reload)
        if (!premiumService.isActivated) {
          await premiumService.activate(config);
        }
        await premiumService.fetchAllPaywalls(ALL_PLACEMENTS, locale);
        queryClient.invalidateQueries({ queryKey: ['gm', 'premium'] });
      } catch (error) {
        console.error('[GMPremium] Initialization failed:', error);
      }
    })();

    const unsubscribe = premiumService.subscribe((event) => {
      if (
        event.type === 'purchase_completed' ||
        event.type === 'restore_completed' ||
        event.type === 'premium_state_changed'
      ) {
        queryClient.invalidateQueries({ queryKey: ['gm', 'premium'] });
      }
    });

    return unsubscribe;
  }, [config, locale, queryClient]);
}

/**
 * Query hook - Get current premium status.
 */
export function usePremiumStatus() {
  return useQuery({
    queryKey: ['gm', 'premium', 'status'],
    queryFn: async () => {
      const profile = await premiumService.refreshProfile();
      return {
        isPremium: premiumService.isPremium,
        activeAccessLevels: premiumService.activeAccessLevels,
        profile,
      };
    },
    staleTime: 30_000,
  });
}

/**
 * Simple hook to check if user is premium.
 */
export function useIsPremium(): boolean {
  const { data } = usePremiumStatus();
  return data?.isPremium ?? false;
}

/**
 * Hook to check if user has a specific access level.
 * Matches hasAccessLevel(_:) from native SDK.
 */
export function useHasAccessLevel(level: string): boolean {
  const { data } = usePremiumStatus();
  return data?.profile?.accessLevels?.[level]?.isActive ?? false;
}

/**
 * Hook to get all access levels.
 * Matches checkSubscriptionStatus(profile:) from native SDK.
 */
export function useAccessLevels(): AccessLevelsDict {
  const { data } = usePremiumStatus();
  return data?.profile?.accessLevels ?? {};
}

/**
 * Query hook - Get a specific paywall.
 */
export function usePaywall(placement: Placements) {
  return useQuery<PremiumManagerModel | null>({
    queryKey: ['gm', 'premium', 'paywall', placement],
    queryFn: () => premiumService.getPaywall(placement) ?? null,
    staleTime: Infinity,
  });
}

/**
 * Hook to get all cached paywalls.
 */
export function usePaywalls(): Map<string, PremiumManagerModel> {
  return premiumService.paywalls;
}

/**
 * Mutation hook - Make a purchase.
 */
export function usePurchase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (product: AdaptyPaywallProduct) =>
      premiumService.purchase(product),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gm', 'premium'] });
    },
  });
}

/**
 * Mutation hook - Restore purchases.
 */
export function useRestorePurchases() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => premiumService.restorePurchases(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gm', 'premium'] });
    },
  });
}

/**
 * Hook for subscription gating.
 * Returns isPremium and a function to require premium access.
 */
export function useSubscriptionGate(onShowPaywall: () => void) {
  const isPremium = useIsPremium();

  const requirePremium = useCallback(
    (onAllowed: () => void) => {
      if (isPremium) {
        onAllowed();
      } else {
        onShowPaywall();
      }
    },
    [isPremium, onShowPaywall],
  );

  return { isPremium, requirePremium };
}

/**
 * Hook to check access level for gating.
 * Matches hasAccessLevel(_:) from native SDK.
 */
export function useAccessLevelGate(
  level: string,
  onShowPaywall: () => void,
) {
  const hasAccess = useHasAccessLevel(level);

  const requireAccess = useCallback(
    (onAllowed: () => void) => {
      if (hasAccess) {
        onAllowed();
      } else {
        onShowPaywall();
      }
    },
    [hasAccess, onShowPaywall],
  );

  return { hasAccess, requireAccess };
}

/**
 * Hook to subscribe to premium events.
 */
export function usePremiumEvents(onEvent: (event: PremiumEvent) => void) {
  useEffect(() => {
    const unsubscribe = premiumService.subscribe(onEvent);
    return unsubscribe;
  }, [onEvent]);
}

/**
 * Hook to get the current profile.
 */
export function useProfile(): AdaptyProfile | null {
  const { data } = usePremiumStatus();
  return data?.profile ?? null;
}

/**
 * Hook to check if Adapty is activated.
 */
export function useIsActivated(): boolean {
  return premiumService.isActivated;
}

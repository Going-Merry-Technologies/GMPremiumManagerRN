import { useEffect, useRef, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AdaptyPaywallProduct } from 'react-native-adapty';
import { premiumService } from './premiumService';
import type { GMPremiumConfig, PremiumManagerModel } from './types';
import { ALL_PLACEMENTS, Placements } from './placements';

/**
 * Engine hook - Initializes Adapty SDK on app boot.
 * Should be called once in the root layout, after Singular is initialized.
 */
export function usePremiumEngine(config: GMPremiumConfig | null): void {
  const booted = useRef(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (booted.current || !config) return;
    booted.current = true;

    (async () => {
      try {
        // Activate Adapty
        await premiumService.activate(config);

        // Fetch all paywalls
        await premiumService.fetchAllPaywalls(ALL_PLACEMENTS);

        // Invalidate premium queries
        queryClient.invalidateQueries({ queryKey: ['gm', 'premium'] });
      } catch (error) {
        console.error('[GMPremium] Initialization failed:', error);
      }
    })();

    // Subscribe to events for cache invalidation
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
  }, [config, queryClient]);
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
 * Query hook - Get a specific paywall.
 */
export function usePaywall(placement: Placements) {
  return useQuery<PremiumManagerModel | undefined>({
    queryKey: ['gm', 'premium', 'paywall', placement],
    queryFn: () => premiumService.getPaywall(placement),
    staleTime: Infinity,
  });
}

/**
 * Mutation hook - Make a purchase.
 */
export function usePurchase() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (product: AdaptyPaywallProduct) => premiumService.purchase(product),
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
 * Hook to subscribe to premium events.
 */
export function usePremiumEvents(
  onEvent: (event: import('./types').PremiumEvent) => void,
) {
  useEffect(() => {
    const unsubscribe = premiumService.subscribe(onEvent);
    return unsubscribe;
  }, [onEvent]);
}

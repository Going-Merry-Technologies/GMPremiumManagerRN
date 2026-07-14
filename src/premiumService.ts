import {
  adapty,
  AdaptyPaywall,
  AdaptyPaywallProduct,
  AdaptyProfile,
} from 'react-native-adapty';
import type {
  GMPremiumConfig,
  PremiumEvent,
  PremiumManagerModel,
} from './types';
import { ACCESS_LEVELS } from './types';

/**
 * GMPremiumService - Wrapper around Adapty SDK for React Native.
 * Equivalent to PremiumManager in the iOS SDK.
 */
class GMPremiumService {
  private paywalls = new Map<string, PremiumManagerModel>();
  private profile: AdaptyProfile | null = null;
  private config: GMPremiumConfig | null = null;
  private isActivated = false;
  private eventListeners: ((event: PremiumEvent) => void)[] = [];

  /**
   * Activate Adapty SDK with the given configuration.
   */
  async activate(config: GMPremiumConfig): Promise<void> {
    if (this.isActivated) {
      console.warn('[GMPremium] Already activated');
      return;
    }

    this.config = config;

    await adapty.activate(config.apiKey, {
      customerUserId: config.customerUserId,
    });

    this.isActivated = true;
    await this.refreshProfile();
    this.emit({ type: 'activated' });
  }

  /**
   * Fetch all paywalls for the given placements.
   */
  async fetchAllPaywalls(placements: string[]): Promise<void> {
    const results = await Promise.allSettled(
      placements.map((id) => this.fetchPaywall(id)),
    );

    let successCount = 0;
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        this.paywalls.set(placements[index], result.value);
        successCount++;
      } else {
        console.error(
          `[GMPremium] Failed to fetch paywall ${placements[index]}:`,
          result.reason,
        );
      }
    });

    this.emit({ type: 'paywalls_fetched', count: successCount });
  }

  /**
   * Fetch a single paywall by placement ID.
   */
  private async fetchPaywall(placementId: string): Promise<PremiumManagerModel> {
    const paywall = await adapty.getPaywall(placementId);
    const products = await adapty.getPaywallProducts(paywall);

    return {
      paywall,
      products,
      remoteConfig: paywall.remoteConfig?.data as Record<string, unknown> | undefined,
      hasViewConfiguration: paywall.hasViewConfiguration,
    };
  }

  /**
   * Get a cached paywall by placement ID.
   */
  getPaywall(placement: string): PremiumManagerModel | undefined {
    return this.paywalls.get(placement);
  }

  /**
   * Check if user has premium access.
   */
  get isPremium(): boolean {
    if (!this.profile) return false;

    const premium = this.profile.accessLevels?.[ACCESS_LEVELS.PREMIUM];
    const premiumPlus = this.profile.accessLevels?.[ACCESS_LEVELS.PREMIUM_PLUS];

    return (premium?.isActive ?? false) || (premiumPlus?.isActive ?? false);
  }

  /**
   * Get all active access levels.
   */
  get activeAccessLevels(): string[] {
    if (!this.profile?.accessLevels) return [];

    return Object.entries(this.profile.accessLevels)
      .filter(([, level]) => level.isActive)
      .map(([key]) => key);
  }

  /**
   * Check if user has a specific access level.
   */
  hasAccessLevel(level: string): boolean {
    return this.profile?.accessLevels?.[level]?.isActive ?? false;
  }

  /**
   * Get the current profile.
   */
  getProfile(): AdaptyProfile | null {
    return this.profile;
  }

  /**
   * Refresh the user profile from Adapty.
   */
  async refreshProfile(): Promise<AdaptyProfile> {
    const previousIsPremium = this.isPremium;
    this.profile = await adapty.getProfile();

    this.emit({ type: 'profile_updated', profile: this.profile });

    if (previousIsPremium !== this.isPremium) {
      this.emit({
        type: 'premium_state_changed',
        isPremium: this.isPremium,
        previousValue: previousIsPremium,
      });
    }

    return this.profile;
  }

  /**
   * Make a purchase.
   */
  async purchase(product: AdaptyPaywallProduct): Promise<void> {
    this.emit({ type: 'purchase_started', product });

    try {
      const result = await adapty.makePurchase(product);

      if (result.type === 'user_cancelled') {
        this.emit({ type: 'purchase_cancelled' });
        return;
      }

      await this.refreshProfile();
      this.emit({ type: 'purchase_completed', product });
    } catch (error) {
      this.emit({ type: 'purchase_failed', error: error as Error });
      throw error;
    }
  }

  /**
   * Restore purchases.
   */
  async restorePurchases(): Promise<void> {
    this.emit({ type: 'restore_started' });

    try {
      await adapty.restorePurchases();
      await this.refreshProfile();
      this.emit({ type: 'restore_completed' });
    } catch (error) {
      this.emit({ type: 'restore_failed', error: error as Error });
      throw error;
    }
  }

  /**
   * Log paywall appearance for analytics.
   */
  async logPaywallShown(paywall: AdaptyPaywall): Promise<void> {
    await adapty.logShowPaywall(paywall);
  }

  /**
   * Identify user (for when customUserId changes after activation).
   */
  async identify(customerUserId: string): Promise<void> {
    await adapty.identify(customerUserId);
    await this.refreshProfile();
  }

  /**
   * Logout user.
   */
  async logout(): Promise<void> {
    await adapty.logout();
    this.profile = null;
  }

  /**
   * Subscribe to events.
   */
  subscribe(listener: (event: PremiumEvent) => void): () => void {
    this.eventListeners.push(listener);
    return () => {
      this.eventListeners = this.eventListeners.filter((l) => l !== listener);
    };
  }

  private emit(event: PremiumEvent): void {
    this.eventListeners.forEach((listener) => listener(event));
  }
}

export const premiumService = new GMPremiumService();

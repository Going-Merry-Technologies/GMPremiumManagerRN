import {
  adapty,
  AdaptyFlow,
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
  private flows = new Map<string, PremiumManagerModel>();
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
   * Fetch all flows for the given placements.
   */
  async fetchAllPaywalls(placements: string[]): Promise<void> {
    const results = await Promise.allSettled(
      placements.map((id) => this.fetchFlow(id)),
    );

    let successCount = 0;
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        this.flows.set(placements[index], result.value);
        successCount++;
      } else {
        console.error(
          `[GMPremium] Failed to fetch flow ${placements[index]}:`,
          result.reason,
        );
      }
    });

    this.emit({ type: 'flows_fetched', count: successCount });
  }

  /**
   * Fetch a single flow by placement ID.
   */
  private async fetchFlow(placementId: string): Promise<PremiumManagerModel> {
    const flow = await adapty.getFlow(placementId);
    const products = await adapty.getPaywallProducts(flow);

    // Get remote config from the flow if available
    const remoteConfig = flow.remoteConfigs?.[0]?.data as Record<string, unknown> | undefined;

    // Check if any paywall has view configuration
    const hasViewConfiguration = flow.paywalls?.some(p => p.hasViewConfiguration) ?? false;

    return {
      flow,
      products,
      remoteConfig,
      hasViewConfiguration,
    };
  }

  /**
   * Get a cached flow by placement ID.
   */
  getPaywall(placement: string): PremiumManagerModel | undefined {
    return this.flows.get(placement);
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
   * Log flow appearance for analytics.
   */
  async logFlowShown(flow: AdaptyFlow): Promise<void> {
    await adapty.logShowFlow(flow);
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

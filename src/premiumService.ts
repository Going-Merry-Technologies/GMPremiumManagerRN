import {
  adapty,
  createFlowView,
  AdaptyFlow,
  AdaptyPaywallProduct,
  AdaptyProfile,
  AdaptyProfileAccessLevel,
  AdaptyRemoteConfig,
  type AdaptyUiView,
} from 'react-native-adapty';
import type {
  AccessLevelsDict,
  GMPremiumConfig,
  PremiumEvent,
  PremiumManagerModel,
} from './types';
import { ACCESS_LEVELS, PremiumManagerError } from './types';

/**
 * Helper to get remote config matching locale.
 * Matches PremiumManagerModel.remoteConfig(in:matching:) from native SDK.
 */
function getRemoteConfig(
  remoteConfigs: AdaptyRemoteConfig[],
  locale: string | null,
): AdaptyRemoteConfig | null {
  if (!remoteConfigs.length) return null;
  if (!locale) return remoteConfigs[0] ?? null;
  return (
    remoteConfigs.find((rc) => rc.locale === locale) ?? remoteConfigs[0] ?? null
  );
}

/**
 * GMPremiumService - Wrapper around Adapty SDK for React Native.
 * Equivalent to PremiumManager in the iOS SDK.
 */
class GMPremiumService {
  private flows = new Map<string, PremiumManagerModel>();
  private profile: AdaptyProfile | null = null;
  private config: GMPremiumConfig | null = null;
  private _isActivated = false;
  private eventListeners: ((event: PremiumEvent) => void)[] = [];

  /**
   * Check if Adapty is activated.
   * Matches isActivated() from native SDK.
   */
  get isActivated(): boolean {
    return this._isActivated;
  }

  /**
   * Activate Adapty SDK with the given configuration.
   * Matches activate(appInstanceId:) from native SDK.
   */
  async activate(config: GMPremiumConfig): Promise<void> {
    if (this._isActivated) {
      throw new Error(PremiumManagerError.AlreadyActivated);
    }

    this.config = config;

    try {
      await adapty.activate(config.apiKey, {
        customerUserId: config.customerUserId,
        observerMode: config.observerMode,
        idfaCollectionDisabled: config.idfaCollectionDisabled,
        ipAddressCollectionDisabled: config.ipAddressCollectionDisabled,
      });

      if (config.appInstanceId) {
        await adapty.setIntegrationIdentifier(
          'firebase_app_instance_id',
          config.appInstanceId,
        );
      }

      this._isActivated = true;
      await this.refreshProfile();
      this.emit({ type: 'adapty_activated' });
    } catch (error) {
      this.emit({ type: 'activation_error', error: error as Error });
      throw error;
    }
  }

  /**
   * Fetch all flows for the given placements.
   * Matches fetchAllPaywalls(for:locale:flowConfigurationOptions:) from native SDK.
   */
  async fetchAllPaywalls(
    placements: string[],
    locale?: string | null,
  ): Promise<void> {
    const results = await Promise.allSettled(
      placements.map((id) => this.fetchFlow(id, locale ?? null)),
    );

    results.forEach((result, index) => {
      const placementId = placements[index];
      if (!placementId) return;

      if (result.status === 'fulfilled') {
        this.flows.set(placementId, result.value);
      } else {
        console.warn(
          `[GMPremium] Failed to fetch flow ${placementId}:`,
          result.reason,
        );
      }
    });

    this.emit({ type: 'paywalls_fetched', paywalls: new Map(this.flows) });
  }

  /**
   * Fetch a single flow by placement ID.
   * Matches fetchPaywall(for:locale:) from native SDK.
   */
  async fetchPaywall(
    placementId: string,
    locale?: string | null,
  ): Promise<AdaptyFlow> {
    return adapty.getFlow(placementId);
  }

  /**
   * Internal: Fetch flow and build PremiumManagerModel.
   */
  private async fetchFlow(
    placementId: string,
    locale: string | null,
  ): Promise<PremiumManagerModel> {
    const flow = await adapty.getFlow(placementId);
    const products = await adapty.getPaywallProducts(flow);

    const rcConfigs: AdaptyRemoteConfig[] = flow.remoteConfigs ?? [];
    const rcConfig = getRemoteConfig(rcConfigs, locale);
    // TODO: react-native-adapty doesn't expose hasViewConfiguration/viewConfigurationId yet
    // Assuming true for now since Flow Builder is enabled in Adapty Dashboard
    const isPaywallBuilderEnabled = true;

    return {
      flow,
      products,
      rcConfigs,
      rcConfig,
      locale,
      isPaywallBuilderEnabled,
    };
  }

  /**
   * Get a cached paywall by placement ID.
   * Matches getPaywall(with:) from native SDK.
   */
  getPaywall(placement: string): PremiumManagerModel | undefined {
    return this.flows.get(placement);
  }

  /**
   * Get all cached paywalls.
   * Matches paywalls property from native SDK.
   */
  get paywalls(): Map<string, PremiumManagerModel> {
    return new Map(this.flows);
  }

  /**
   * Check if user has premium access.
   * Matches isPremium property from native SDK.
   */
  get isPremium(): boolean {
    if (!this.profile) return false;

    const premium = this.profile.accessLevels?.[ACCESS_LEVELS.PREMIUM];
    const premiumPlus = this.profile.accessLevels?.[ACCESS_LEVELS.PREMIUM_PLUS];

    return (premium?.isActive ?? false) || (premiumPlus?.isActive ?? false);
  }

  /**
   * Get all active access levels.
   * Matches activeAccessLevels property from native SDK.
   */
  get activeAccessLevels(): string[] {
    if (!this.profile?.accessLevels) return [];

    return Object.entries(this.profile.accessLevels)
      .filter(([, level]) => level.isActive)
      .map(([key]) => key);
  }

  /**
   * Check subscription status and return all access levels.
   * Matches checkSubscriptionStatus(profile:) from native SDK.
   */
  checkSubscriptionStatus(profile?: AdaptyProfile): AccessLevelsDict {
    const p = profile ?? this.profile;
    return p?.accessLevels ?? {};
  }

  /**
   * Check if user has a specific access level.
   * Matches hasAccessLevel(_:in:) from native SDK.
   */
  hasAccessLevel(level: string, profile?: AdaptyProfile): boolean {
    const p = profile ?? this.profile;
    return p?.accessLevels?.[level]?.isActive ?? false;
  }

  /**
   * Get all active access level identifiers from a profile.
   * Matches getActiveAccessLevels(in:) from native SDK.
   */
  getActiveAccessLevels(profile?: AdaptyProfile): string[] {
    const p = profile ?? this.profile;
    if (!p?.accessLevels) return [];

    return Object.entries(p.accessLevels)
      .filter(([, level]) => level.isActive)
      .map(([key]) => key);
  }

  /**
   * Get detailed information about a specific access level.
   * Matches getAccessLevel(_:in:) from native SDK.
   */
  getAccessLevel(
    level: string,
    profile?: AdaptyProfile,
  ): AdaptyProfileAccessLevel | null {
    const p = profile ?? this.profile;
    return p?.accessLevels?.[level] ?? null;
  }

  /**
   * Get the current profile.
   */
  getProfile(): AdaptyProfile | null {
    return this.profile;
  }

  /**
   * Fetch profile from Adapty.
   * Matches fetchProfile() from native SDK.
   */
  async fetchProfile(): Promise<AdaptyProfile> {
    this.profile = await adapty.getProfile();
    this.emit({ type: 'profile_loaded', profile: this.profile });
    return this.profile;
  }

  /**
   * Refresh the user profile and emit events if premium state changed.
   * Matches refreshPremiumState() from native SDK.
   */
  async refreshProfile(): Promise<AdaptyProfile> {
    const previousIsPremium = this.isPremium;
    this.profile = await adapty.getProfile();

    this.emit({ type: 'profile_updated', profile: this.profile });

    if (previousIsPremium !== this.isPremium) {
      this.emit({
        type: 'premium_state_changed',
        oldValue: previousIsPremium,
        newValue: this.isPremium,
      });
    }

    return this.profile;
  }

  /**
   * Make a purchase.
   * Matches purchase(with:source:) from native SDK.
   */
  async purchase(product: AdaptyPaywallProduct): Promise<void> {
    this.emit({ type: 'purchase_started', product });

    try {
      const result = await adapty.makePurchase(product);

      if (result.type === 'user_cancelled') {
        this.emit({ type: 'purchase_cancelled', product });
        return;
      }

      await this.refreshProfile();
      this.emit({
        type: 'purchase_completed',
        product,
        isPremium: this.isPremium,
      });
    } catch (error) {
      this.emit({ type: 'purchase_failed', error: error as Error });
      throw error;
    }
  }

  /**
   * Restore purchases.
   * Matches restorePurchase() from native SDK.
   */
  async restorePurchases(): Promise<void> {
    this.emit({ type: 'restore_started' });

    try {
      await adapty.restorePurchases();
      await this.refreshProfile();

      if (this.isPremium) {
        this.emit({ type: 'restore_completed' });
      } else {
        this.emit({ type: 'no_restore_available' });
      }
    } catch (error) {
      this.emit({ type: 'restore_failed', error: error as Error });
      throw error;
    }
  }

  /**
   * Log flow appearance for analytics.
   * Matches logPaywallOpen(for:) from native SDK.
   */
  async logFlowShown(flow: AdaptyFlow): Promise<void> {
    await adapty.logShowFlow(flow);
  }

  /**
   * Alias for logFlowShown to match native SDK naming.
   */
  async logPaywallOpen(flow: AdaptyFlow): Promise<void> {
    await this.logFlowShown(flow);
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
   * Present paywall modal for a placement.
   * Equivalent to GMAdaptyPaywallPresenter in the iOS SDK.
   */
  async presentPaywall(
    placement: string,
    options?: {
      iosPresentationStyle?: 'full_screen' | 'page_sheet';
      onClose?: () => void;
      onPurchaseCompleted?: (product: AdaptyPaywallProduct) => void;
      onPurchaseFailed?: (product: AdaptyPaywallProduct, error: Error) => void;
      onRestoreCompleted?: (profile: AdaptyProfile) => void;
      onRestoreFailed?: (error: Error) => void;
    },
  ): Promise<AdaptyUiView> {
    const model = this.getPaywall(placement);
    if (!model) {
      throw new Error(`[GMPremium] No paywall found for placement: ${placement}`);
    }

    // Create the view
    const view = await createFlowView(model.flow);

    // Set event handlers
    view.setEventHandlers({
      onCloseButtonPress: async () => {
        await view.dismiss();
        options?.onClose?.();
      },
      onPurchaseCompleted: async (_result: unknown, product: AdaptyPaywallProduct) => {
        await this.refreshProfile();
        options?.onPurchaseCompleted?.(product);
      },
      onPurchaseFailed: (error: Error, product: AdaptyPaywallProduct) => {
        options?.onPurchaseFailed?.(product, error);
      },
      onRestoreCompleted: async (profile: AdaptyProfile) => {
        await this.refreshProfile();
        options?.onRestoreCompleted?.(profile);
      },
      onRestoreFailed: (error: Error) => {
        options?.onRestoreFailed?.(error);
      },
    });

    // Log paywall appearance
    await this.logPaywallOpen(model.flow);

    // Present the view
    await view.present({
      iosPresentationStyle: options?.iosPresentationStyle ?? 'full_screen',
    });

    return view;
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

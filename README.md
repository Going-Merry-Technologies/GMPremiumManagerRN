# GMPremiumManagerRN

Going Merry Premium Manager SDK wrapper for React Native. Provides subscription management and paywall display using Adapty.

## Installation

```bash
npm install github:Going-Merry-Technologies/GMPremiumManagerRN
```

### Peer Dependencies

```bash
npx expo install react-native-adapty @tanstack/react-query
npx expo prebuild
```

> **Nota**: `react-native-adapty` v4+ já inclui a UI embutida. Não é necessário instalar `@adapty/react-native-ui` separadamente.

---

## 1. Configure

GMPremiumManager needs to be configured once in your root layout. For `customerUserId`, use the unique identifier created when the user installed the app (Firebase ID, AppsFlyer ID, etc.).

```typescript
import { usePremiumEngine } from '@goingmerry/gm-premium-manager-rn';

function App() {
  usePremiumEngine({
    apiKey: process.env.EXPO_PUBLIC_ADAPTY_API_KEY!,
    customerUserId: 'unique_user_id',
    observerMode: false,
    idfaCollectionDisabled: false,
    ipAddressCollectionDisabled: false,
    appInstanceId: firebaseAppInstanceId, // Optional: Firebase Analytics ID
  });

  return <YourApp />;
}
```

### Configuration Options

| Option | Type | Description |
|--------|------|-------------|
| `apiKey` | `string` | Your Adapty API key (required) |
| `customerUserId` | `string` | Unique user identifier |
| `observerMode` | `boolean` | Enable observer mode for third-party purchase handling |
| `idfaCollectionDisabled` | `boolean` | Disable IDFA collection |
| `ipAddressCollectionDisabled` | `boolean` | Disable IP address collection |
| `appInstanceId` | `string` | Firebase App Instance ID for analytics integration |

---

## 2. Activation and Fetching Paywall Flows

Once configured, `usePremiumEngine` automatically activates Adapty and fetches all paywall flows for the placements defined in `Placements` enum.

You can also pass a locale for localized content:

```typescript
usePremiumEngine(config, 'pt-BR'); // With locale
```

### Custom Placements

Edit `src/placements.ts` to add your placements:

```typescript
export enum Placements {
  Onboarding = 'onboarding',
  Launch = 'launch',
  Settings = 'settings',
}

export const ALL_PLACEMENTS = Object.values(Placements);
```

---

## 3. Listening to Premium Manager Events

Use `usePremiumEvents` hook to listen to SDK events:

```typescript
import { usePremiumEvents } from '@goingmerry/gm-premium-manager-rn';
import { useCallback } from 'react';

function MyComponent() {
  const handleEvent = useCallback((event: PremiumEvent) => {
    switch (event.type) {
      case 'adapty_activated':
        console.log('Adapty activated');
        break;
      case 'purchase_completed':
        console.log('Purchase completed:', event.product);
        showSuccessToast();
        break;
      case 'purchase_failed':
        console.error('Purchase failed:', event.error);
        showErrorToast(event.error.message);
        break;
      case 'premium_state_changed':
        console.log(`Premium changed: ${event.oldValue} → ${event.newValue}`);
        break;
    }
  }, []);

  usePremiumEvents(handleEvent);

  return <YourUI />;
}
```

### Available Events

```typescript
type PremiumEvent =
  // Activation
  | { type: 'adapty_activated' }
  | { type: 'activation_error'; error: Error }
  // Paywalls
  | { type: 'paywalls_fetched'; paywalls: Map<string, PremiumManagerModel> }
  // Profile
  | { type: 'profile_loaded'; profile: AdaptyProfile }
  | { type: 'profile_updated'; profile: AdaptyProfile }
  // Purchase
  | { type: 'purchase_started'; product: AdaptyPaywallProduct }
  | { type: 'purchase_completed'; product: AdaptyPaywallProduct; isPremium: boolean }
  | { type: 'purchase_failed'; error: Error }
  | { type: 'purchase_cancelled'; product: AdaptyPaywallProduct }
  // Restore
  | { type: 'restore_started' }
  | { type: 'restore_completed' }
  | { type: 'restore_failed'; error: Error }
  | { type: 'no_restore_available' }
  // Premium State
  | { type: 'premium_state_changed'; oldValue: boolean; newValue: boolean };
```

---

## 4. Accessing Paywall Flow

Once paywalls are fetched, access them with `usePaywall`:

```typescript
import { usePaywall, Placements } from '@goingmerry/gm-premium-manager-rn';

function PaywallScreen() {
  const { data: model } = usePaywall(Placements.Launch);

  if (!model) return <Loading />;

  // Access products
  console.log(model.products);

  // Access remote config (locale-matched)
  console.log(model.rcConfig?.data);

  // Access all remote configs
  console.log(model.rcConfigs);

  // Check if Paywall Builder is enabled
  console.log(model.isPaywallBuilderEnabled);
}
```

### PremiumManagerModel Structure

```typescript
interface PremiumManagerModel {
  flow: AdaptyFlow;                    // The paywall flow
  products: AdaptyPaywallProduct[];    // Available products
  rcConfigs: AdaptyRemoteConfig[];     // All remote configs
  rcConfig: AdaptyRemoteConfig | null; // Locale-matched remote config
  locale: string | null;               // Current locale
  isPaywallBuilderEnabled: boolean;    // Whether Paywall Builder UI is available
}
```

---

## 5. Presenting Paywall

Use `premiumService.presentPaywall()` to show the paywall modal. It automatically:
- Creates and presents the flow view
- Logs paywall appearance
- Handles purchase and updates premium state
- Handles restore and updates premium state

```typescript
import { premiumService, Placements } from '@goingmerry/gm-premium-manager-rn';

async function showPaywall() {
  try {
    await premiumService.presentPaywall(Placements.Launch, {
      onClose: () => {
        console.log('Paywall closed');
      },
      onPurchaseCompleted: (product) => {
        console.log('Purchase completed:', product);
      },
      onRestoreCompleted: (profile) => {
        console.log('Restore completed');
      },
    });
  } catch (error) {
    console.error('Failed to present paywall:', error);
  }
}
```

### presentPaywall Options

| Option | Type | Description |
|--------|------|-------------|
| `iosPresentationStyle` | `'full_screen' \| 'page_sheet'` | iOS modal presentation style (default: `'full_screen'`) |
| `onClose` | `() => void` | Called when user taps close button |
| `onPurchaseCompleted` | `(product) => void` | Called after successful purchase |
| `onPurchaseFailed` | `(product, error) => void` | Called on purchase error |
| `onRestoreCompleted` | `(profile) => void` | Called after successful restore |
| `onRestoreFailed` | `(error) => void` | Called on restore error |

### Using with Subscription Gate

```typescript
import { useSubscriptionGate, premiumService, Placements } from '@goingmerry/gm-premium-manager-rn';

function PremiumFeature() {
  const { isPremium, requirePremium } = useSubscriptionGate(async () => {
    await premiumService.presentPaywall(Placements.Launch);
  });

  const handleAction = () => {
    requirePremium(() => {
      // Only runs if user is premium
      performPremiumAction();
    });
  };

  return <Button onPress={handleAction}>Premium Action</Button>;
}

---

## 6. Purchase

Use `usePurchase` mutation hook:

```typescript
import { usePurchase } from '@goingmerry/gm-premium-manager-rn';

function PaywallActions({ product }) {
  const { mutate: purchase, isPending } = usePurchase();

  return (
    <Button
      onPress={() => purchase(product)}
      disabled={isPending}
    >
      {isPending ? 'Processing...' : 'Subscribe'}
    </Button>
  );
}
```

Or use the service directly:

```typescript
import { premiumService } from '@goingmerry/gm-premium-manager-rn';

await premiumService.purchase(product);
```

---

## 7. Restore

Use `useRestorePurchases` mutation hook:

```typescript
import { useRestorePurchases } from '@goingmerry/gm-premium-manager-rn';

function RestoreButton() {
  const { mutate: restore, isPending } = useRestorePurchases();

  return (
    <Button onPress={() => restore()} disabled={isPending}>
      Restore Purchases
    </Button>
  );
}
```

---

## 8. Accessing Premium State

Premium state is automatically updated when Adapty activates and after purchase/restore events.

```typescript
import { useIsPremium, usePremiumStatus } from '@goingmerry/gm-premium-manager-rn';

function MyComponent() {
  // Simple boolean check
  const isPremium = useIsPremium();

  // Full status with profile
  const { data } = usePremiumStatus();

  if (isPremium) {
    return <PremiumContent />;
  }

  return <FreeContent />;
}
```

---

## 9. Checking Access Levels

The SDK supports multiple access levels beyond just "premium" (e.g., "pro", "vip", "basic").

### Check if a Specific Access Level is Active

```typescript
import { useHasAccessLevel, premiumService } from '@goingmerry/gm-premium-manager-rn';

function MyComponent() {
  // Using hook
  const hasPro = useHasAccessLevel('pro');

  // Using service with current profile
  const hasVIP = premiumService.hasAccessLevel('vip');

  // Using service with specific profile
  const hasBasic = premiumService.hasAccessLevel('basic', profile);
}
```

### Get All Active Access Levels

```typescript
import { useAccessLevels, usePremiumStatus } from '@goingmerry/gm-premium-manager-rn';

function MyComponent() {
  // Using hook (returns dict)
  const accessLevels = useAccessLevels();

  // Using status hook
  const { data } = usePremiumStatus();
  const levels = data?.activeAccessLevels; // string[]

  // Using service
  const levels = premiumService.activeAccessLevels;
  const levels = premiumService.getActiveAccessLevels(profile);
}
```

### Get Detailed Access Level Information

Returns full `AdaptyProfileAccessLevel` object with expiration date, renewal status, etc.

```typescript
import { premiumService } from '@goingmerry/gm-premium-manager-rn';

// Get detailed info
const proLevel = premiumService.getAccessLevel('pro');

if (proLevel) {
  console.log('Expires:', proLevel.expiresAt);
  console.log('Will renew:', proLevel.willRenew);
  console.log('Is active:', proLevel.isActive);
}

// With specific profile
const vipLevel = premiumService.getAccessLevel('vip', profile);
```

### Access Level Gating

```typescript
import { useAccessLevelGate } from '@goingmerry/gm-premium-manager-rn';

function ProFeature() {
  const { hasAccess, requireAccess } = useAccessLevelGate('pro', () => {
    router.push('/paywall');
  });

  const handleAction = () => {
    requireAccess(() => {
      // Only runs if user has 'pro' access
      performProAction();
    });
  };

  return <Button onPress={handleAction}>Pro Feature</Button>;
}
```

---

## 10. Logging Paywall Appearance

For custom paywalls, log appearance for Adapty analytics. AdaptyUI paywalls are tracked automatically.

```typescript
import { premiumService } from '@goingmerry/gm-premium-manager-rn';

// When showing custom paywall
await premiumService.logPaywallOpen(model.flow);
// or
await premiumService.logFlowShown(model.flow);
```

---

## 11. Subscription Gate

Helper hook to gate premium features:

```typescript
import { useSubscriptionGate } from '@goingmerry/gm-premium-manager-rn';
import { useRouter } from 'expo-router';

function PremiumFeature() {
  const router = useRouter();
  const { isPremium, requirePremium } = useSubscriptionGate(() => {
    router.push('/paywall');
  });

  const handleAction = () => {
    requirePremium(() => {
      // This only runs if user is premium
      performPremiumAction();
    });
  };

  return <Button onPress={handleAction}>Premium Action</Button>;
}
```

---

## Full API Reference

### Service (`premiumService`)

| Method | Description |
|--------|-------------|
| `activate(config)` | Activate Adapty SDK |
| `fetchAllPaywalls(placements, locale?)` | Fetch paywalls for placements |
| `fetchPaywall(placementId, locale?)` | Fetch single paywall |
| `getPaywall(placement)` | Get cached paywall |
| `presentPaywall(placement, options?)` | Present paywall modal |
| `isPremium` | Check premium status (getter) |
| `isActivated` | Check if SDK is activated (getter) |
| `activeAccessLevels` | Get active access level IDs (getter) |
| `paywalls` | Get all cached paywalls (getter) |
| `hasAccessLevel(level, profile?)` | Check specific access level |
| `getAccessLevel(level, profile?)` | Get detailed access level info |
| `getActiveAccessLevels(profile?)` | Get all active access levels |
| `checkSubscriptionStatus(profile?)` | Get all access levels dict |
| `purchase(product)` | Make purchase |
| `restorePurchases()` | Restore purchases |
| `fetchProfile()` | Fetch profile from Adapty |
| `refreshProfile()` | Refresh profile and emit events |
| `getProfile()` | Get current cached profile |
| `logPaywallOpen(flow)` | Log paywall appearance |
| `logFlowShown(flow)` | Alias for logPaywallOpen |
| `identify(customerUserId)` | Identify user |
| `logout()` | Logout user |
| `subscribe(listener)` | Subscribe to events |

### Hooks

| Hook | Description |
|------|-------------|
| `usePremiumEngine(config, locale?)` | Initialize SDK (use once in root) |
| `usePremiumStatus()` | Query premium status with profile |
| `useIsPremium()` | Simple boolean premium check |
| `useHasAccessLevel(level)` | Check specific access level |
| `useAccessLevels()` | Get all access levels dict |
| `usePaywall(placement)` | Get paywall for placement |
| `usePaywalls()` | Get all cached paywalls |
| `usePurchase()` | Purchase mutation |
| `useRestorePurchases()` | Restore mutation |
| `useSubscriptionGate(onShowPaywall)` | Gate premium features |
| `useAccessLevelGate(level, onShowPaywall)` | Gate by access level |
| `usePremiumEvents(onEvent)` | Subscribe to events |
| `useProfile()` | Get current profile |
| `useIsActivated()` | Check if SDK is activated |

### Types

```typescript
// Configuration
interface GMPremiumConfig {
  apiKey: string;
  customerUserId?: string;
  observerMode?: boolean;
  idfaCollectionDisabled?: boolean;
  ipAddressCollectionDisabled?: boolean;
  appInstanceId?: string;
}

// Paywall Model
interface PremiumManagerModel {
  flow: AdaptyFlow;
  products: AdaptyPaywallProduct[];
  rcConfigs: AdaptyRemoteConfig[];
  rcConfig: AdaptyRemoteConfig | null;
  locale: string | null;
  isPaywallBuilderEnabled: boolean;
}

// Access Levels
type AccessLevelsDict = Record<string, AdaptyProfileAccessLevel>;

// Placements
enum Placements {
  Onboarding = 'onboarding',
  Launch = 'launch',
}

// Errors
enum PremiumManagerError {
  NoRestore = 'NO_RESTORE',
  PaywallFetchingError = 'PAYWALL_FETCHING_ERROR',
  AlreadyActivated = 'ALREADY_ACTIVATED',
  UserCancelledPurchase = 'USER_CANCELLED_PURCHASE',
}
```

---

## License

MIT

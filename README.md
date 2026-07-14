# GMPremiumManagerRN

Going Merry Premium Manager SDK wrapper for React Native. Provides subscription management and paywall display using Adapty.

## Installation

```bash
npm install github:Going-Merry-Technologies/GMPremiumManagerRN
```

### Peer Dependencies

```bash
npx expo install react-native-adapty @adapty/react-native-ui @tanstack/react-query
npx expo prebuild
```

## Usage

### 1. Initialize in Root Layout

```typescript
import { usePremiumEngine } from '@goingmerry/gm-premium-manager-rn';
import { useCustomUserId } from '@goingmerry/gm-singular-rn';

function App() {
  const customUserId = useCustomUserId();

  usePremiumEngine({
    apiKey: process.env.EXPO_PUBLIC_ADAPTY_API_KEY!,
    customerUserId: customUserId, // From GMSingular
  });

  return <YourApp />;
}
```

### 2. Check Premium Status

```typescript
import { useIsPremium, usePremiumStatus } from '@goingmerry/gm-premium-manager-rn';

function MyComponent() {
  const isPremium = useIsPremium();
  const { data } = usePremiumStatus();

  if (isPremium) {
    return <PremiumContent />;
  }

  return <FreeContent />;
}
```

### 3. Display Paywall

```typescript
import { usePaywall, Placements } from '@goingmerry/gm-premium-manager-rn';
import { AdaptyPaywallView } from '@adapty/react-native-ui';

function PaywallScreen() {
  const { data: model } = usePaywall(Placements.Launch);

  if (!model?.hasViewConfiguration) {
    return <CustomPaywall products={model?.products} />;
  }

  return (
    <AdaptyPaywallView
      paywall={model.paywall}
      onPurchaseCompleted={() => navigation.goBack()}
      onRestoreCompleted={() => navigation.goBack()}
      onRequestClose={() => navigation.goBack()}
    />
  );
}
```

### 4. Make Purchases

```typescript
import { usePurchase, useRestorePurchases } from '@goingmerry/gm-premium-manager-rn';

function PaywallActions() {
  const { mutate: purchase, isPending } = usePurchase();
  const { mutate: restore } = useRestorePurchases();

  return (
    <>
      <Button onPress={() => purchase(product)} disabled={isPending}>
        Subscribe
      </Button>
      <Button onPress={() => restore()}>
        Restore Purchases
      </Button>
    </>
  );
}
```

### 5. Subscription Gate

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

## API

### `premiumService`

- `activate(config)` - Activate Adapty SDK
- `fetchAllPaywalls(placements)` - Fetch paywalls for placements
- `getPaywall(placement)` - Get cached paywall
- `isPremium` - Check premium status
- `activeAccessLevels` - Get active access levels
- `hasAccessLevel(level)` - Check specific access level
- `purchase(product)` - Make purchase
- `restorePurchases()` - Restore purchases
- `refreshProfile()` - Refresh user profile
- `subscribe(listener)` - Subscribe to events

### Hooks

- `usePremiumEngine(config)` - Initialize SDK (use once in root)
- `usePremiumStatus()` - Query premium status
- `useIsPremium()` - Simple boolean premium check
- `usePaywall(placement)` - Get paywall for placement
- `usePurchase()` - Purchase mutation
- `useRestorePurchases()` - Restore mutation
- `useSubscriptionGate(onShowPaywall)` - Gate premium features
- `usePremiumEvents(onEvent)` - Subscribe to events

### Placements

```typescript
enum Placements {
  Onboarding = 'onboarding',
  Launch = 'launch',
}
```

## Events

```typescript
type PremiumEvent =
  | { type: 'activated' }
  | { type: 'paywalls_fetched'; count: number }
  | { type: 'purchase_started'; product }
  | { type: 'purchase_completed'; product }
  | { type: 'purchase_failed'; error }
  | { type: 'purchase_cancelled' }
  | { type: 'restore_started' }
  | { type: 'restore_completed' }
  | { type: 'restore_failed'; error }
  | { type: 'premium_state_changed'; isPremium; previousValue }
  | { type: 'profile_updated'; profile };
```

## License

MIT

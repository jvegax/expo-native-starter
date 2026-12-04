---
name: expo-agent-foundry-sdks-wrappers
description: "Part of expo-agent-foundry. How to add a library or SDK to an Expo SDK 58 app - choosing it, installing with expo install, native modules and development builds, config plugins instead of ios/android edits - and where it may be imported - UI wrappers in shared/ui, service wrappers in shared/lib, SDK initializers in config/sdks (critical or deferred), providers in providers/, platform files. Open it before installing any dependency or touching a third-party API."
---

# Libraries, SDKs and wrappers

## Rule: one door per library

A third-party package is imported in exactly one wrapper. The rest of the app imports the wrapper, which speaks the app's vocabulary. Replacing the library, mocking it in tests or fixing a bug in its usage then touches one folder.

| Kind of library | Its door | Example in the starter |
| --- | --- | --- |
| UI primitive (list, image, icon, input, bottom sheet) | `shared/ui/<name>/<name>.tsx` | `<List>` over LegendList, `<Image>` over expo-image, `<Icon>` over expo-symbols, `<TextField>` over `TextInput` |
| Service or client (http, storage, analytics, payments, flags) | `shared/lib/<name>/<name>.ts` | `http` over `fetch`, `storage` over MMKV + SecureStore |
| SDK start-up (`init`, `configure`, keys) | `config/sdks/<sdk>.ts`, registered in `config/sdks/initialize-sdks.ts` | crash reporting, analytics |
| Something that wraps the React tree (`Provider`, `ErrorBoundary`) | `providers/<name>-provider.tsx`, composed in `providers/app-providers.tsx` | keyboard, query client, theme |
| Platform-only behavior | `<name>.android.tsx` / `<name>.ios.tsx` siblings inside the same wrapper folder | `keyboard-provider.android.tsx` |

Libraries that are the app's own vocabulary need no wrapper: `react`, `react-native` (except the primitives you replaced), `expo-router` in screens and layouts, the query library's hooks inside `queries/` and `mutations/`, the store library inside `*.store.ts`, `react-i18next`'s `useTranslation`.

## Before installing

1. **Is it already there?** Search `src/shared/ui`, `src/shared/lib` and `package.json`. Two image components or two HTTP clients is the failure mode this rule prevents.
2. **Is there an Expo module?** Prefer `expo-*` packages (maintained per SDK, config plugins included). Check https://docs.expo.dev/versions/latest/.
3. **Does it have native code?** If yes, it will not run in Expo Go: the app needs a new development build.

## Installing (Expo SDK 58)

```bash
npx expo install <package>     # never npm/yarn/pnpm/bun add: picks the version matching the SDK
npx expo install --check       # flags versions that do not match the SDK
npx expo-doctor                # config and dependency problems
```

With Bun use `bunx expo install`. Then:

- **Native configuration** (permissions, keys, entitlements) goes through the library's config plugin in `app.config.ts` (`plugins: [['expo-camera', { cameraPermission: '...' }]]`). With Continuous Native Generation, `ios/` and `android/` are generated: never edit them by hand.
- **Native module** → rebuild: `npx expo run:ios|android` locally or an EAS development build, and tell the team the old build no longer works.
- **Keys**: public keys reach the app through `app.config.ts` → `extra` → `config/env.ts` (see `config-bootstrap/SUBSKILL.md`). Secret keys never ship in the bundle.

## Registering an SDK

```ts
// config/sdks/analytics.ts
import { env } from '@/config/env';

export function initAnalytics(): void {
  Analytics.init({ key: env.ANALYTICS_KEY, enabled: env.isProduction });
}
```

```ts
// config/sdks/initialize-sdks.ts
const criticalInitializers = [initCrashReporting];  // sync, before the first render: only what must observe startup
const deferredInitializers = [initAnalytics];       // after first frames (requestIdleCallback): everything else
```

`config/bootstrap.ts` runs critical initializers first and schedules deferred ones last. Each initializer is wrapped so one failing SDK never blocks startup. Default to deferred: every critical SDK delays the first frame.

## Writing the wrapper

```ts
// shared/lib/analytics/analytics.ts: the only file features and screens import
import Analytics from 'some-analytics-sdk';

export type AnalyticsEvent = { name: 'club_created' | 'member_invited'; props?: Record<string, string> };

let ready = false;
const queue: AnalyticsEvent[] = [];

export function markAnalyticsReady(): void {
  ready = true;
  queue.splice(0).forEach(track);
}

export function track(event: AnalyticsEvent): void {
  if (!ready) {
    queue.push(event); // a deferred SDK is not ready on the first frames: queue, never throw
    return;
  }
  Analytics.track(event.name, event.props);
}
```

- Export app concepts (`track(event)`, `<Image>`), not the SDK's API surface. Re-export a library type only when callers truly need it.
- Set the app's defaults once inside the wrapper (cache policy, transitions, `recycleItems`) so callers cannot forget them.
- Tolerate calls before initialization.
- A wrapper lives in `shared/`, so it may not import features. It receives app data through arguments.

## Validate

```bash
# where is a library imported? (expect only its wrapper folder)
grep -rlE "from '(expo-image|@legendapp/list)" src
grep -rlE "from '(react-native-mmkv|expo-secure-store)'" src
# replaced react-native primitives used outside their wrapper (expect no output)
grep -rnE "import \{[^}]*\b(FlatList|SectionList|Image|TextInput)\b[^}]*\} from 'react-native'" src | grep -vE "src/shared/ui/(list|image|text-field)/"
# hand-edited native folders (CNG: expect no tracked ios/ or android/)
git ls-files ios android | head -1
# dependency versions match the installed Expo SDK
npx expo install --check
```

Configure which libraries are wrapped (and where) in `agent-foundry.config.json` (see `validation/SUBSKILL.md`), then run `node <skill-dir>/validation/scripts/check-arch.mjs --only wrapped-import`.

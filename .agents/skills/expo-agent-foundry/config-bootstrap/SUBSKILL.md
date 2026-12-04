---
name: expo-agent-foundry-config-bootstrap
description: "Part of expo-agent-foundry. The composition root of an Expo SDK 58 app - environments in app.config.ts validated once in config/env.ts, the bootstrap sequence called from the root layout, the provider stack in providers/, i18n namespaces per domain, and ambient types. Open it before adding an env var, a provider, a startup step, a language or a translation namespace."
---

# Config, bootstrap and providers

`config/` and `providers/` wire the app together once. Everything else receives what it needs from them and never configures itself.

## `src/config/`

| File | Owns |
| --- | --- |
| `env.ts` | Reads `Constants.expoConfig.extra`, validates it with a schema, exports `env`. The only reader of environment values. |
| `app.ts` | Constants that do not change per environment (`appConfig.name`, page size). |
| `bootstrap.ts` | The startup sequence, called once at module scope of `src/app/_layout.tsx`. |
| `http.ts` | Configures the shared http wrapper: base URL, token getter, 401 handler. |
| `query-client.ts` (+ persister, managers) | The single query client, its defaults, focus and online wiring. |
| `auth.ts` | Reactions to session changes (clear caches on sign out). |
| `i18n/` | Supported languages, the namespace registry, the i18n instance. |
| `sdks/` | One initializer per SDK + the critical/deferred registry (see `sdks-wrappers/SUBSKILL.md`). |

Features, components and screens import only `config/env` and `config/app`.

## Environments

```
APP_ENV=production|preview  ─►  app.config.ts (environment map)  ─►  expoConfig.extra  ─►  config/env.ts (schema)  ─►  env.API_URL
```

1. `app.config.ts` (no `app.json`) holds one entry per environment: name, scheme, bundle id, API URL. It exposes the resolved values under `extra`. Build profiles in `eas.json` set `APP_ENV`.
2. `config/env.ts` validates `extra` and throws at startup on a bad config, so a wrong build fails immediately instead of calling the wrong API.
3. Adding a value: add it to both environments in `app.config.ts`, expose it in `extra`, add it to the schema in `env.ts`. Values in `extra` ship inside the bundle: public values only.
4. Nothing else reads `process.env` or `expoConfig`.

## Bootstrap

```ts
// src/app/_layout.tsx
bootstrap(); // module scope: runs once, before any route renders

export default function RootLayout() {
  return (
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
}
```

```ts
// src/config/bootstrap.ts
export function bootstrap(): void {
  initializeCriticalSdks(); // first, so crash reporting sees the rest
  setupHttp();
  setupAuth();
  setupQueryManagers();
  scheduleDeferredSdks();   // last: runs after the first frames
}
```

Keep it synchronous and short: it is on the startup path. Every `_layout.tsx` is evaluated at startup too, so none of them imports heavy modules.

## Providers

`providers/app-providers.tsx` is the only place the provider stack is assembled, outermost first, one provider per file:

```
GestureHandlerRootView → KeyboardProvider → QueryProvider → ThemeProvider → I18nextProvider → {children}
```

Expo Router already renders a `SafeAreaProvider` above the root layout; do not add another. Providers may use `config/` and `shared/`, never features. A provider that needs app state reads a store in `shared/stores/`.

## i18n

- One namespace per domain: `features/<d>/i18n/{en,es}.json` + `resources.ts`; shared strings in `shared/i18n` (`common`).
- Every namespace is registered once in `config/i18n/resources.ts`. Keys are typed from that file (`types/i18next.d.ts`), so a typo fails `tsc`.
- Views use their own domain's namespace: `useTranslation('club')`.
- Adding a language: `config/i18n/languages.ts`, a JSON per namespace, and the `expo-localization` plugin's locales in `app.config.ts` (native change: new build).

## `src/types/`

Ambient declarations only: `env.d.ts`, `i18next.d.ts`, library module augmentations. No runtime code, no app types (those live in `features/<d>/types` or `shared/types`).

## Validate

```bash
# env read only in config/ (expect no output)
grep -rnE "process\.env|expoConfig" src | grep -vE "^src/(config|types)/"
# bootstrap is called once, from the root layout (expect exactly one line)
grep -rn "bootstrap()" src/app
# providers composed in one place (expect only app-providers.tsx)
grep -rl "Provider>" src --include='*.tsx' | xargs grep -l "QueryProvider\|ThemeProvider" | grep -v '^src/providers/'
# every feature namespace is registered (prints unregistered domains)
for d in src/features/*/i18n; do n=$(basename "$(dirname "$d")"); grep -q "@/features/$n/i18n/resources" src/config/i18n/resources.ts || echo "$n"; done
# the resolved config per environment
APP_ENV=production npx expo config --type public | grep -A5 extra
```

Checker: `node <skill-dir>/validation/scripts/check-arch.mjs --only env-access,boundary`.

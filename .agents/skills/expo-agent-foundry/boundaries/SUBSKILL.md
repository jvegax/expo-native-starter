---
name: expo-agent-foundry-boundaries
description: "Part of expo-agent-foundry. The dependency rules between src/ folders (app, screens, components, features, shared, config, providers, types), why each exists, how to resolve a forbidden import by moving code instead of breaking the rule, and grep checks that prove them. Open it before adding an import that crosses folders."
---

# Boundaries: who may import whom

The folders form layers. Dependencies point one way: routes → screens → components → features → shared. Composition (`config/`, `providers/`) sits on the side and is wired once at startup.

```
app/ ──► screens/ ──► components/<d> ──► features/<d> ──► shared/
  │          └────────────────────────────────┘ (screens may skip components)
  └──► providers/ ──► config/ ──► features/*/i18n, features/*/store
```

## The table

| From | May import | Never |
| --- | --- | --- |
| `app/` | `screens/` (screens and `screens/navigation` layouts), `providers/`, `config/`, `shared/` | `features/`, `components/` |
| `screens/<d>` | `components/` and `features/` of any domain, `shared/`, `config/env`, `config/app`, own-domain `*.styles.ts` | `app/`, `providers/`, other `config/`, any other `*-screen` file |
| `components/<d>` | `components/<d>` (own domain), `features/` (any), `shared/`, `config/env`, `config/app` | `app/`, `screens/`, `providers/`, other domains' components |
| `features/<d>` | `features/<d>`, other features' `types/` and `store/`, `shared/`, `config/env`, `config/app` | views (`app/`, `screens/`, `components/`), `providers/`, other features' `api/`, `queries/`, `mutations/` |
| `shared/` | `shared/`, `config/env`, `config/app` | everything else |
| `providers/` | `config/`, `shared/` | `features/`, `components/`, `screens/`, `app/` |
| `config/` | `shared/`, `providers/`, `features/*/i18n`, `features/*/store` | `app/`, `screens/`, `components/`, other feature layers |
| `types/` (ambient `.d.ts`) | type imports from `config/`, `shared/` | views |

A `*.stories.tsx` follows the rules of the folder it sits in. Its one extra permission is importing the view it renders, including a screen's story importing that screen.

## Why each rule exists

- **Routes import only screens.** Expo Router turns every file in `app/` into a route, and every `_layout.tsx` is evaluated at startup. Keeping logic out of `app/` keeps navigation readable and startup cheap.
- **Screens are the only place where domains meet.** A home screen may render `ClubCard` and call `useClubsQuery`. If components could cross domains, deleting a domain would break unrelated ones.
- **Features never import views.** Data code stays testable without React Native and reusable from any screen.
- **Another feature exposes only `types/` and `store/`.** Types are the contract and stores are shared client state (the session). Fetching another domain's data from inside a feature hides a cross-domain dependency; let the screen compose both queries instead.
- **`shared/` knows nothing about the app.** That is what makes it shared. If it needs domain data, it receives it through props or arguments.
- **`config/` is the composition root.** It may reach into features to register i18n namespaces and read stores (the http token getter reads the session store). Nothing reaches into `config/` except for `env` and `app` constants.

## A forbidden import means the code is in the wrong folder

| You want to | Do this instead |
| --- | --- |
| Use a `club` component in `components/event` | Extract its generic part into `shared/ui/<name>/` and use it in both |
| Render a screen inside another screen | Extract the shared part as a component or a section component |
| Read the session in a route `_layout.tsx` | Put the layout in `screens/navigation/<navigator>/<name>-layout.tsx` and re-export it from the route |
| Call another domain's API from a feature | Let the screen call both queries; or move the shared entity to its own domain |
| Use a domain type in `shared/` | Make the shared code generic (`<T>`) and pass the type from the caller |
| Read an env var in a component | Import `env` from `@/config/env` (or receive the value through props) |

Never solve it with a relative import, a re-export from a neutral folder, or a copy of the code.

## Validate

Each command prints nothing when the rule holds.

```bash
# routes never import features or components
grep -rnE "from '@/(features|components)/" src/app
# features never import views, routes or providers
grep -rnE "from '@/(app|screens|components|providers)/" src/features
# shared never imports the app
grep -rnE "from '@/(app|screens|components|features|providers)/" src/shared
# nothing outside config/ and app/ imports config beyond env and app
grep -rnE "from '@/config/" src/screens src/components src/features src/shared | grep -vE "@/config/(env|app)'"
# a screen never imports a screen
grep -rnE "from '@/screens/.*-screen'" src/screens
# a component imports only its own domain (prints offenders for every domain)
for d in src/components/*/; do n=$(basename "$d"); grep -rnE "from '@/components/" "$d" | grep -v "@/components/$n/"; done
# a feature imports from other features only types/ and store/
for d in src/features/*/; do n=$(basename "$d"); grep -rnoE "from '@/features/[^/]+/[^/]+" "$d" | grep -v "@/features/$n/" | grep -vE "/(types|store)$"; done
```

All of the above in one run, with file and line: `node <skill-dir>/validation/scripts/check-arch.mjs --only boundary`.

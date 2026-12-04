---
name: expo-agent-foundry
description: "Source-tree architecture guide for scalable Expo apps (Expo SDK 58, Expo Router, everything under src/, the layout of jvegax/expo-native-starter) - where routes, screens, navigator layouts, components, features (api services, queries, mutations, types, stores), shared design-system wrappers, SDK setup, providers and config go; how files are named; which layer may import which; how a library or SDK is installed and wrapped; how styles, tokens and themes are organized whatever the styling engine (StyleSheet for new projects; NativeWind, Uniwind, Unistyles, Tamagui, Restyle or styled-components when the project already uses one) and how one codebase serves web, iOS and Android; optionally, when the project uses Storybook, how stories map atomic design (atoms to full screens) onto the tree; and how to prove all of it with grep/find one-liners and a zero-dependency checker script. Tool-agnostic: it prescribes no linter, formatter or Prettier config. Use it whenever you create, move, split or review anything under src/ in an Expo app that follows (or should follow) this layout, even if the request only says \"add a screen\", \"fetch X\", \"add a service\", \"install Y\", \"wire up an SDK\", \"style this\", \"add dark mode\", \"make it work on web\", \"where should this go\", \"refactor this folder\" or \"check the architecture\". Covers structure only; not visual design, taste, copy or animation."
---

# expo-agent-foundry

A guide to how code is split across `src/` in an Expo Router app (Expo SDK 58): a folder tree that explains the business, where every file does one thing, nothing exists twice, and every rule can be checked by a machine. This file is the map. Each section is a sub-skill in its own folder (`<section>/SUBSKILL.md`): open only the ones the task touches.

Reference implementation: [jvegax/expo-native-starter](https://github.com/jvegax/expo-native-starter). The `club` domain (`src/features/club`, `src/components/club`, `src/screens/club`) is the example used everywhere below.

## Five principles

1. **The tree screams the domain.** `features/`, `components/` and `screens/` are split by business domain, then by entity. You find "where members are invited" by reading folder names, not by grepping.
2. **Data and views are separate trees.** `features/` holds data and domain logic, `components/` and `screens/` hold views. Views import features; features never import views.
3. **Routes are addresses, not code.** `src/app/` only maps URLs to screens. Logic, state and styles live in `screens/`.
4. **Every third-party library has one door.** A library is imported in exactly one wrapper (`shared/ui/<x>`, `shared/lib/<x>`, `config/sdks/<x>`, `providers/<x>`); the rest of the app imports the wrapper.
5. **Explicit imports, small files.** Always `@/` plus the declaring file: no relative paths and **no barrels** (no `index.ts`, no `export *`, no file that re-exports `@/` modules). In React Native a barrel is a performance bug, not a style choice: Metro bundles everything it re-exports into the native bundle, its eager `require()`s run on the startup path, and it breeds require cycles. A `.tsx` grows as a folder of small files (max 150 lines), never as one long file.

## Folder map

Every path below follows the templates `features/<domain>/<layer>/<entity>/<file>`, `components/<domain>/<entity>/<component>/<file>` and `screens/<domain>/<entity>/<name>-screen.tsx`. The full annotated tree of the reference starter is in the [repository README](https://github.com/jvegax/expo-agent-foundry#your-src-at-a-glance).

```
src/
├── app/                                ROUTES ONLY: re-export a screen or a layout
│   ├── _layout.tsx                     bootstrap() + <AppProviders> + <RootNavigator/>
│   ├── (auth)/sign-in.tsx              → @/screens/auth/session/sign-in-screen
│   └── (app)/(tabs)/clubs/
│       ├── _layout.tsx                 → @/screens/navigation/section/…-layout
│       ├── index.tsx                   → @/screens/club/club/club-list-screen
│       └── [clubId].tsx                reads params, renders <ClubDetailScreen/>
├── screens/                            COMPOSITION: queries + components + navigation
│   ├── club/club/
│   │   ├── club-list-screen.tsx        <name>-screen.tsx → <Name>Screen
│   │   └── club-screens.styles.ts      layout styles of the entity's screens
│   └── navigation/<navigator>/         layouts that need app state
│       └── root/root-navigator.tsx     the only <Stack.Protected> auth gate
├── components/                         DOMAIN UI: <domain>/<entity>/<component>/
│   └── club/member/
│       ├── member-row/
│       │   ├── member-row.tsx          MemberRow + MemberRowProps
│       │   ├── member-row-avatar.tsx   child: sibling file, not a subfolder
│       │   └── member-row.styles.ts    its styles, in the project's engine
│       └── club-members-section/       section: owns its child-entity query
├── features/                           DATA + LOGIC: <domain>/<layer>/<entity>/
│   └── club/
│       ├── types/club/                 club.types.ts (Dto + domain) · club.mappers.ts
│       ├── api/club/                   get-clubs.api.ts: one endpoint per file
│       ├── queries/club/               club.keys.ts · get-clubs.query.ts
│       ├── mutations/club/             update-club.mutation.ts (owns cache updates)
│       ├── store/filters/              club-filters.store.ts (Zustand + selectors)
│       ├── hooks/club/                 use-club-permissions.ts (no fetching)
│       ├── utils/club/                 helpers, mock-<thing>.ts
│       └── i18n/                       en.json · es.json · resources.ts
├── shared/                             DOMAIN-FREE
│   ├── ui/<name>/<name>.tsx            design system + UI wrappers (list, image)
│   ├── lib/<name>/<name>.ts            service wrappers: http/client.ts, storage/
│   ├── theme/                          tokens, themes, use-theme facade, engine setup
│   └── hooks/ utils/ types/ i18n/      generic helpers, "common" namespace
├── config/                             COMPOSITION ROOT, wired once at startup
│   ├── env.ts · app.ts                 the only config views may import
│   ├── bootstrap.ts                    critical SDKs → http → auth → deferred
│   ├── http.ts                         configureHttp({ baseUrl, getToken, … })
│   ├── query-client.ts                 the single QueryClient + its defaults
│   └── i18n/ sdks/                     namespace registry · one initializer per SDK
├── providers/                          app-providers.tsx + one <name>-provider.tsx each
└── types/                              ambient .d.ts only (env, i18next, augmentations)
```

## Patterns and where they live

Know the pattern, know the folder. Do not reimplement one of these somewhere else.

| Kind | Pattern | Home |
| --- | --- | --- |
| Creational | Factory | `<entity>.keys.ts`, `<x>QueryOptions()`, `createStyles(theme)` in `*.styles.ts` (StyleSheet), `buildClub()` fixtures |
| Creational | Singleton (module instance) | `config/query-client.ts`, `shared/lib/http/client.ts`, `shared/lib/storage/storage.ts`, each `*.store.ts` |
| Creational | Lazy initialization | deferred SDKs in `config/sdks/initialize-sdks.ts` |
| Structural | Facade | `shared/lib/<name>/` (http over fetch, storage over MMKV + SecureStore) |
| Structural | Adapter | `*.mappers.ts` (DTO → domain), `shared/ui/<name>/` library wrappers, `config/query-managers.ts`, `shared/theme/use-theme.ts` over the styling engine |
| Structural | Decorator | `providers/*-provider.tsx`, stacked once in `app-providers.tsx` |
| Structural | Composite | a component folder: parent `.tsx` + sibling child files (the tree rule) |
| Structural | Flyweight | `shared/theme/use-styles.ts`: one style object per (factory, theme), with StyleSheet (other engines do it internally) |
| Behavioral | Observer | store subscriptions + exported selectors; `config/auth.ts`; `<Stack.Protected>` guards |
| Behavioral | Command | `*.mutation.ts`: the request plus its cache updates |
| Behavioral | Strategy | storage routing by `SECRET_KEYS`; `.web.tsx` / `.android.tsx` / `.ios.tsx` twins; mock vs real `api/` body |
| Behavioral | Mediator | screens: components emit events, the screen decides |
| Architectural | Composition root + DI | `config/` (`configureHttp({ getToken })`), `bootstrap.ts` |
| Architectural | Gateway + Data Mapper | `api/` functions + `*.mappers.ts`; DTOs never leave them |
| Architectural | Registry | `config/sdks/initialize-sdks.ts`, `config/i18n/resources.ts` |

## Which sub-skill to open

| Task | Open |
| --- | --- |
| Where does this file go, what is it called, how do I import it | [`structure/SUBSKILL.md`](structure/SUBSKILL.md) |
| Which folder may import which, and why | [`boundaries/SUBSKILL.md`](boundaries/SUBSKILL.md) |
| New route, screen, tab, modal, navigator layout | [`routes-screens/SUBSKILL.md`](routes-screens/SUBSKILL.md) |
| New component, splitting a big one, domain vs design system | [`components/SUBSKILL.md`](components/SUBSKILL.md) |
| New endpoint, service, query, mutation, DTO, mapper, mock | [`data-layer/SUBSKILL.md`](data-layer/SUBSKILL.md) |
| Shared client state, stores, persistence, secrets | [`state/SUBSKILL.md`](state/SUBSKILL.md) |
| Styles, tokens, themes, dark mode, a styling library (NativeWind, Uniwind, Unistyles, Tamagui…), web + native from one codebase | [`styling/SUBSKILL.md`](styling/SUBSKILL.md) |
| Installing a library or SDK, writing a wrapper, native modules | [`sdks-wrappers/SUBSKILL.md`](sdks-wrappers/SUBSKILL.md) |
| Env vars, bootstrap order, providers, i18n namespaces | [`config-bootstrap/SUBSKILL.md`](config-bootstrap/SUBSKILL.md) |
| Proving the rules hold (CI, PR review, audits) | [`validation/SUBSKILL.md`](validation/SUBSKILL.md) |
| **Only if the project has Storybook** (`.rnstorybook/`) or the team adds it: stories, atomic levels, variants, breaking a design into components | [`storybook/SUBSKILL.md`](storybook/SUBSKILL.md) |

## The rules in one screen

- A route file is a one-line re-export (`export { ClubListScreen as default } from '@/screens/club/club/club-list-screen'`) or reads params and renders the screen. Nothing else.
- A screen calls query hooks, composes components and decides navigation. It never imports another screen.
- A component belongs to one domain (`components/club/...`) or to none (`shared/ui/...`). It never imports another domain's components. A new look is a variant of an existing component, not a copy.
- If the project has Storybook, every new reusable view ships with its `*.stories.tsx` next to it, titled by atomic level (`Atoms/…`, `Organisms/<Domain>/…`, `Screens/<Domain>/…`).
- Style with the engine the project already has (StyleSheet in a new project) and never add a second one. Every value comes from the tokens in `shared/theme`, every style lives in the view's `.styles.ts`, and a web difference goes in `Platform.select` or a `.web.tsx` twin, never a `Platform.OS` branch in JSX.
- Network calls exist only in `features/<d>/api/<entity>/*.api.ts`, through the shared `http` client. Components and screens see domain types, never DTOs.
- Server data lives in the TanStack Query cache; shared client state in a Zustand `*.store.ts`; everything else in `useState`.
- A new library is installed with `npx expo install` (`bunx expo install` with Bun), imported in one wrapper, and confined there by lint.
- Environment values are read once, in `config/env.ts`. SDKs are initialized once, from `config/bootstrap.ts`.
- Never create a barrel: import every module from the file that declares it (`@/shared/ui/button/button`, not `@/shared/ui`). Run `check-arch.mjs --only no-barrel` after adding files; see `structure/SUBSKILL.md` for why.
- Before writing a type, helper or component, search `src/shared` and the reference domain.

## Done criteria

Work is done when both pass from the project root (with Bun, use `bunx` instead of `npx`), plus whatever lint or format scripts the project already has (this skill does not prescribe any):

```bash
npx tsc --noEmit                                    # types, typed routes, typed i18n keys
node <skill-dir>/validation/scripts/check-arch.mjs  # structure, naming, boundaries, thin routes, wrappers
```

`<skill-dir>` is the folder holding this file (for example `.claude/skills/expo-agent-foundry` or `.agents/skills/expo-agent-foundry`). The checker needs no install; [`validation/SUBSKILL.md`](validation/SUBSKILL.md) shows how to wire it into `package.json` and CI.

## Adopting it in an existing app

Do not move everything at once. Run the checker to get the list of violations (add a `agent-foundry.config.json` to `ignore` legacy folders while they wait). Then migrate one domain per change, in this order: features (data) → components → screens → routes. New code follows the rules from day one.

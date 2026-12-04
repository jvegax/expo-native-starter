---
name: expo-vega-arch
description: "Source-tree architecture guide for scalable Expo apps (Expo SDK 58, Expo Router, everything under src/, the layout of jvegax/expo-native-starter) - where routes, screens, navigator layouts, components, features (api services, queries, mutations, types, stores), shared design-system wrappers, SDK setup, providers and config go; how files are named; which layer may import which; how a library or SDK is installed and wrapped; and how to prove all of it with grep/find one-liners and a zero-dependency checker script. Tool-agnostic: it prescribes no linter, formatter or Prettier config. Use it whenever you create, move, split or review anything under src/ in an Expo app that follows (or should follow) this layout, even if the request only says \"add a screen\", \"fetch X\", \"add a service\", \"install Y\", \"wire up an SDK\", \"where should this go\", \"refactor this folder\" or \"check the architecture\". Covers structure only; not visual design, taste, copy or animation."
---

# expo-vega-arch

A guide to how code is split across `src/` in an Expo Router app (Expo SDK 58): a folder tree that explains the business, where every file does one thing, nothing exists twice, and every rule can be checked by a machine. This file is the map. Each section is a sub-skill in its own folder (`<section>/SUBSKILL.md`): open only the ones the task touches.

Reference implementation: [jvegax/expo-native-starter](https://github.com/jvegax/expo-native-starter). The `club` domain (`src/features/club`, `src/components/club`, `src/screens/club`) is the example used everywhere below.

## Five principles

1. **The tree screams the domain.** `features/`, `components/` and `screens/` are split by business domain, then by entity. You find "where members are invited" by reading folder names, not by grepping.
2. **Data and views are separate trees.** `features/` holds data and domain logic, `components/` and `screens/` hold views. Views import features; features never import views.
3. **Routes are addresses, not code.** `src/app/` only maps URLs to screens. Logic, state and styles live in `screens/`.
4. **Every third-party library has one door.** A library is imported in exactly one wrapper (`shared/ui/<x>`, `shared/lib/<x>`, `config/sdks/<x>`, `providers/<x>`); the rest of the app imports the wrapper.
5. **Explicit imports, small files.** Always `@/` plus the declaring file: no relative paths, no `index.ts` barrels, no `export *`. A `.tsx` grows as a folder of small files (max 150 lines), never as one long file.

## Folder map

```
src/
├── app/          Expo Router routes ONLY: re-export a screen or a navigator layout from @/screens
├── screens/      <domain>/<entity>/<name>-screen.tsx: composition (queries + components)
│   └── navigation/<navigator>/   navigator layouts that need app state (auth gate, tabs, drawer)
├── components/   <domain>/<entity>/<component>/<component>.tsx: domain UI
├── features/     <domain>/<layer>/<entity>/: api, queries, mutations, types, store, hooks, utils, i18n
├── shared/       domain-free code: ui/ (design system + UI wrappers), lib/ (service wrappers),
│                 theme/, hooks/, utils/, types/, constants/, i18n/ (common namespace)
├── config/       composition root: env, app constants, bootstrap, http setup, query client, i18n, sdks/
├── providers/    React providers, composed once in app-providers.tsx
└── types/        ambient .d.ts only
```

## Which sub-skill to open

| Task | Open |
| --- | --- |
| Where does this file go, what is it called, how do I import it | [`structure/SUBSKILL.md`](structure/SUBSKILL.md) |
| Which folder may import which, and why | [`boundaries/SUBSKILL.md`](boundaries/SUBSKILL.md) |
| New route, screen, tab, modal, navigator layout | [`routes-screens/SUBSKILL.md`](routes-screens/SUBSKILL.md) |
| New component, splitting a big one, domain vs design system | [`components/SUBSKILL.md`](components/SUBSKILL.md) |
| New endpoint, service, query, mutation, DTO, mapper, mock | [`data-layer/SUBSKILL.md`](data-layer/SUBSKILL.md) |
| Shared client state, stores, persistence, secrets | [`state/SUBSKILL.md`](state/SUBSKILL.md) |
| Installing a library or SDK, writing a wrapper, native modules | [`sdks-wrappers/SUBSKILL.md`](sdks-wrappers/SUBSKILL.md) |
| Env vars, bootstrap order, providers, i18n namespaces | [`config-bootstrap/SUBSKILL.md`](config-bootstrap/SUBSKILL.md) |
| Proving the rules hold (CI, PR review, audits) | [`validation/SUBSKILL.md`](validation/SUBSKILL.md) |

## The rules in one screen

- A route file is a one-line re-export (`export { ClubListScreen as default } from '@/screens/club/club/club-list-screen'`) or reads params and renders the screen. Nothing else.
- A screen calls query hooks, composes components and decides navigation. It never imports another screen.
- A component belongs to one domain (`components/club/...`) or to none (`shared/ui/...`). It never imports another domain's components.
- Network calls exist only in `features/<d>/api/<entity>/*.api.ts`, through the shared `http` client. Components and screens see domain types, never DTOs.
- Server data lives in the TanStack Query cache; shared client state in a Zustand `*.store.ts`; everything else in `useState`.
- A new library is installed with `npx expo install` (`bunx expo install` with Bun), imported in one wrapper, and confined there by lint.
- Environment values are read once, in `config/env.ts`. SDKs are initialized once, from `config/bootstrap.ts`.
- Before writing a type, helper or component, search `src/shared` and the reference domain.

## Done criteria

Work is done when both pass from the project root (with Bun, use `bunx` instead of `npx`), plus whatever lint or format scripts the project already has (this skill does not prescribe any):

```bash
npx tsc --noEmit                                    # types, typed routes, typed i18n keys
node <skill-dir>/validation/scripts/check-arch.mjs  # structure, naming, boundaries, thin routes, wrappers
```

`<skill-dir>` is the folder holding this file (for example `.claude/skills/expo-vega-arch` or `.agents/skills/expo-vega-arch`). The checker needs no install; [`validation/SUBSKILL.md`](validation/SUBSKILL.md) shows how to wire it into `package.json` and CI.

## Adopting it in an existing app

Do not move everything at once. Run the checker to get the list of violations (add a `vega-arch.config.json` to `ignore` legacy folders while they wait). Then migrate one domain per change, in this order: features (data) → components → screens → routes. New code follows the rules from day one.

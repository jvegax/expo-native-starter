---
name: expo-agent-foundry-validation
description: "Part of expo-agent-foundry. How to prove an Expo app follows the architecture without depending on any linter or formatter - tsc, a zero-dependency Node checker (check-arch.mjs, rules and config), grep/find one-liners, worked violation → fix examples, package.json, git hook and CI wiring, and a PR review checklist. Open it to audit a project, review a change, or set up automated checks."
---

# Validation

Three levels, from cheapest to most complete. None needs ESLint, Prettier or any other tool configuration; the project keeps whatever lint and format setup it already has.

1. **One-liners**: every sub-skill ends with `grep`/`find` commands that print nothing when its rules hold. Use them while working.
2. **The checker**: `scripts/check-arch.mjs` runs every rule at once with file and line. Use it before finishing a task, in a git hook and in CI.
3. **Review**: the checklist at the end covers what a machine cannot judge (is this really generic? is this the right domain?).

Plus `npx tsc --noEmit`, which proves typed routes, typed translation keys and the `@/` alias resolve.

## The checker

Node 18+, no install, reads `src/` of the current directory:

```bash
node <skill-dir>/validation/scripts/check-arch.mjs                # human output, exit 1 on errors
node <skill-dir>/validation/scripts/check-arch.mjs --strict       # warnings also fail
node <skill-dir>/validation/scripts/check-arch.mjs --json         # for scripts and CI annotations
node <skill-dir>/validation/scripts/check-arch.mjs --only boundary,route-thin
node <skill-dir>/validation/scripts/check-arch.mjs --root ../other-app --src app-src
```

On the reference starter:

```
check-arch: 167 files in src/ (styling: stylesheet), 0 error(s), 0 warning(s) - architecture OK
```

### Rules

| Rule | Checks |
| --- | --- |
| `boundary` | The import table in `boundaries/SUBSKILL.md` (every `@/` import, including `export ... from` and `import()`) |
| `no-relative-import` | No `./` or `../` imports |
| `no-barrel` | No `index.ts` outside `src/app`, no `export * from` / `export * as`, no `export { … } from` an `@/` or relative module outside `src/app` (library type re-exports in wrappers are fine). Why: `structure/SUBSKILL.md` |
| `named-exports` | No default exports outside `src/app` (a `*.stories.tsx` may default-export its `meta`) |
| `entity-folder` | `features/<d>/<layer>/<entity>/`, `components/<d>/<entity>/<component>/`, `screens/<d>/<entity>/` |
| `component-entry` | A component folder has `<folder>.tsx` (warning) |
| `layer-suffix` | `.api.ts`, `.query.ts`/`.keys.ts`, `.mutation.ts`, `.store.ts`, `use-*.ts`, `-screen.tsx` per folder (platform twins `.web.tsx`, `.styles.web.ts` included) |
| `kebab-case` | Files and folders (Expo Router syntax allowed in `src/app`) |
| `route-thin` | No state, data hooks or styles (`StyleSheet.create`, `className=`) in `src/app`; more than 20 lines is a warning |
| `max-lines` | `.tsx` files over 150 non-blank lines |
| `wrapped-import` | Each wrapped library imported only from its wrapper folder |
| `no-direct-fetch` | `fetch()` only in `shared/lib/http/` |
| `env-access` | `process.env` / `expoConfig` only in `config/` and `types/` |
| `story-location` | Stories only next to views (`shared/ui`, `shared/theme`, `components`, `screens`), never in `src/app` or `screens/navigation` |
| `story-title` | The `meta` title matches the folder: `Atoms\|Molecules\|Templates/…` in `shared/ui`, `Foundations/…` in `shared/theme`, `Organisms/<Domain>/…`, `Screens/<Domain>/…` |
| `story-coverage` | Each `shared/ui` and `components` entry file has a sibling `<name>.stories.tsx` (warning; screens on request) |
| `style-engine` | One styling engine: a warning when two are installed and `styling.engine` is unset, and on each import of an engine that is not the project's |
| `style-location` | Style definitions (`StyleSheet.create`, `tv()` / `cva()`, `styled()`) only in a `*.styles.ts`, `shared/theme/` or `providers/` (warning; stories exempt) |
| `raw-style-value` | No hex / `rgb()` / `hsl()` string outside `shared/theme/`, and no Tailwind arbitrary value (`bg-[#…]`, `p-[13px]`) anywhere (warning; stories exempt) |

The checker reads the styling engine from `package.json` (StyleSheet when none is installed) and prints it in the summary. A default `wrapped-import` entry keeps engine APIs (`react-native-unistyles`, `nativewind`, `uniwind`, Restyle, styled-components, Emotion, `tailwind-variants`, `class-variance-authority`, `tailwind-merge`) in `*.styles.ts`, `shared/theme`, `shared/ui`, `providers` and `config`. Tamagui is a UI kit, so its primitives stay allowed anywhere. See `styling/SUBSKILL.md`.

The three `story-*` rules only run when the project has a `.rnstorybook/` folder. A default `wrapped-import` entry keeps `storybook` / `@storybook/*` imports inside `*.stories.tsx`. See `storybook/SUBSKILL.md`.

### Configuration (optional)

`agent-foundry.config.json` at the project root. Every field is optional:

```json
{
  "src": "src",
  "maxTsxLines": 150,
  "maxRouteLines": 20,
  "ignore": ["legacy/**"],
  "disable": ["component-entry"],
  "fetchAllow": ["shared/lib/http/**"],
  "envAllow": ["config/**", "types/**"],
  "wrapped": [
    { "modules": ["@shopify/flash-list"], "allow": ["shared/ui/list/**"], "use": "<List> from @/shared/ui/list/list" },
    { "modules": ["posthog-react-native"], "allow": ["shared/lib/analytics/**", "config/sdks/**"], "use": "track from @/shared/lib/analytics/analytics" }
  ],
  "replaceWrapped": false,
  "storybook": { "require": ["shared/ui", "components", "screens"] },
  "styling": { "engine": "nativewind", "rawValueAllow": ["shared/theme/**"] }
}
```

`wrapped` entries are added to the defaults (the starter's libraries: LegendList, expo-image, expo-symbols, MMKV, SecureStore, axios, zustand, TanStack Query hooks, i18next, expo-constants, router navigators). A default only fires if the project imports that library. Set `replaceWrapped: true` to use only your list. `styling.engine` is needed only when two engines are installed (`stylesheet`, `unistyles`, `nativewind`, `uniwind`, `tamagui`, `restyle`, `styled-components`, `emotion`); `rawValueAllow` lists the globs where raw colors may appear (the token source). `storybook` is detected from `.rnstorybook/`; set it to an object to choose which folders need stories, or to `false` to turn the Storybook rules off. An entry with `names` restricts only those named imports (`{ "modules": ["react-native"], "names": ["FlatList"], ... }`); `exact: true` matches the module name without subpaths. Paths in `allow`, `ignore`, `fetchAllow` and `envAllow` are globs relative to `src/`.

## Worked examples: violation → output → fix

**A route that fetches.**

```tsx
// src/app/(app)/details/[id].tsx
import { useClubsQuery } from '@/features/club/queries/club/get-clubs.query';
```
```
error  boundary  src/app/(app)/details/[id].tsx:2  "@/features/club/queries/club/get-clubs.query": routes render a screen from @/screens; they never import features or components
```
Fix: create `screens/club/club/club-detail-screen.tsx` with the query, and make the route `export { ClubDetailScreen as default } from '@/screens/club/club/club-detail-screen'`.

**A component borrowing from another domain.**

```
error  boundary  src/components/club/member/member-row/member-helpers.tsx:1  "@/components/home/home/welcome-card/welcome-card": components/club may import only its own domain's components; a generic one belongs in @/shared/ui
```
Fix: extract the generic part to `shared/ui/<name>/`, use it from both domains.

**A helper dropped at a layer root.**

```
error  entity-folder  src/features/club/api/helpers.ts:1  features/club/api/ holds entity folders, not files: move it to api/<entity>/helpers.ts
```
Fix: an api file is one endpoint (`api/club/get-club-stats.api.ts`); a helper goes to `utils/<entity>/`.

**A barrel "for convenience".**

```ts
// src/shared/ui/ui-kit.ts
export { Button } from '@/shared/ui/button/button';
export { Text } from '@/shared/ui/text/text';
```
```
error  no-barrel  src/shared/ui/ui-kit.ts:2  re-exports "@/shared/ui/button/button": import it from its declaring file instead
```
Fix: delete the file and import `Button` from `@/shared/ui/button/button` in each caller. Metro would otherwise bundle and evaluate every re-exported module for every importer.

**A library used outside its wrapper.**

```
error  wrapped-import  src/components/club/club/club-card/club-badge.tsx:1  FlatList from "react-native" is wrapped: use <List> from @/shared/ui/list/list
```
Fix: import `<List>` from the wrapper. If the wrapper lacks a feature, extend the wrapper.

**A screen reading env and fetching.**

```
error  env-access       src/screens/club/club/club-stats-screen.tsx:2  environment values are read once in @/config/env; import env from there
error  no-direct-fetch  src/screens/club/club/club-stats-screen.tsx:2  fetch() is wrapped: call http from @/shared/lib/http/client in an api/ function
```
Fix: `api/club/get-club-stats.api.ts` + `queries/club/get-club-stats.query.ts`; the screen calls `useClubStatsQuery()`.

## Wiring it in

Copy the script into the repo so CI does not depend on where the skill is installed:

```bash
mkdir -p scripts && cp <skill-dir>/validation/scripts/check-arch.mjs scripts/
```

```json
// package.json
{ "scripts": { "check:arch": "node scripts/check-arch.mjs", "typecheck": "tsc --noEmit" } }
```

Git hook (no hook manager needed):

```bash
printf '#!/bin/sh\nnode scripts/check-arch.mjs || exit 1\n' > .git/hooks/pre-commit && chmod +x .git/hooks/pre-commit
```

GitHub Actions:

```yaml
# .github/workflows/architecture.yml
name: architecture
on: [pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22 }
      - run: node scripts/check-arch.mjs --strict
```

Only changed domains, for a quick local loop:

```bash
git diff --name-only main -- src | cut -d/ -f2-3 | sort -u   # which layer/domain folders the branch touches
```

## Review checklist (what the checker cannot judge)

- [ ] Is the domain right? (`members` under `club`, or its own domain?) Would a newcomer find it by folder name?
- [ ] Is each new `shared/` file truly generic (no domain words in names, props or copy)?
- [ ] Does any new code duplicate something in `shared/` or in another domain?
- [ ] Is each new screen just composition, with child-entity data in section components?
- [ ] Do mutations update or invalidate every query that shows the changed data?
- [ ] Do DTOs stop at the mappers?
- [ ] Is each new library behind one wrapper, installed with `expo install`, and does the PR say a new development build is needed if it is native?
- [ ] Are new env values validated in `config/env.ts`, and new strings present in every language file?

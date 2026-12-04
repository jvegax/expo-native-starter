---
name: expo-agent-foundry-structure
description: "Part of expo-agent-foundry. Folder anatomy (domain → entity in three trees), file naming with layer suffixes, @/ imports of the declaring file, no barrels, and the 150-line tree rule for .tsx files. Open it to decide where a file goes, what it is called and how it is imported."
---

# Structure: where a file goes and what it is called

## One domain, three trees

A domain (`club`, `auth`, `payments`) can appear in three trees, and each tree is split by entity (`club`, `member`, `event`). No layer folder ever holds loose files.

```
features/club/                          data + domain logic (no React views)
├── api/        club/ member/           one async function per endpoint
├── queries/    club/ member/           <entity>.keys.ts + get-<x>.query.ts
├── mutations/  club/ member/           <verb>-<entity>.mutation.ts
├── types/      club/ member/           <entity>.types.ts + <entity>.mappers.ts
├── store/ hooks/ utils/                created on demand, same entity split
└── i18n/       en.json es.json resources.ts    (the one layer without entity folders)

components/club/                        domain views
├── club/       club-card/{club-card.tsx, club-card-header.tsx, club-card.styles.ts}
└── member/     member-row/{member-row.tsx, member-row.styles.ts}

screens/club/                           composition
└── club/       club-list-screen.tsx  club-detail-screen.tsx  club-screens.styles.ts
```

Path templates:

| Tree | Template |
| --- | --- |
| features | `features/<domain>/<layer>/<entity>/<file>` (`i18n/` files sit directly in `i18n/`) |
| components | `components/<domain>/<entity>/<component>/<file>` |
| screens | `screens/<domain>/<entity>/<name>-screen.tsx` |

A domain may exist in only one tree: `features/home` can be just `i18n/`, and `screens/navigation` has no features or components.

## Naming

Files are kebab-case with a layer suffix. Exports are named (never `default`, except routes in `src/app` and the Storybook `meta` of a `*.stories.tsx`) and match the file name.

| Thing | File | Export |
| --- | --- | --- |
| API function | `api/club/get-clubs.api.ts` | `getClubs` |
| Query keys | `queries/club/club.keys.ts` | `clubKeys` |
| Query | `queries/club/get-clubs.query.ts` | `clubsQueryOptions`, `useClubsQuery` |
| Mutation | `mutations/club/update-club.mutation.ts` | `useUpdateClubMutation` |
| Types / mappers | `types/club/club.types.ts` / `club.mappers.ts` | `Club`, `ClubDto`, `UpdateClubInput` / `toClub` |
| Store | `store/filters/club-filters.store.ts` | `useClubFiltersStore` |
| Hook | `hooks/club/use-club-permissions.ts` | `useClubPermissions` |
| Component | `club-card/club-card.tsx` | `ClubCard`, `ClubCardProps` |
| Styles | `club-card/club-card.styles.ts` (`.styles.web.ts` for a web-only twin) | `createStyles` with StyleSheet; the engine's own form otherwise (`styles`, `clubCardStyles = tv(…)`), see `styling/SUBSKILL.md` |
| Platform twin | `club-card/club-card.web.tsx` | the same `ClubCard` and props as `club-card.tsx` |
| Screen | `club/club-list-screen.tsx` | `ClubListScreen` |
| Navigator layout | `navigation/tabs/app-tabs-layout.tsx` | `AppTabsLayout` |
| Wrapper | `shared/lib/analytics/analytics.ts` | `track`, `identify` |
| Fixtures | `utils/club/club.fixtures.ts` | `buildClub`, `buildClubs` |
| Story (only with Storybook) | `club-card/club-card.stories.tsx` | `default meta`, `Default`, `AllVariants` |

If an entity collides with a global (`Event`, `Image`, `Notification`), prefix it (`ClubEvent`) so a missing import cannot resolve to the DOM type.

## Imports

- **Always `@/`**, even between siblings: `import { ClubCardHeader } from '@/components/club/club/club-card/club-card-header'`. Set it up once in `tsconfig.json`: `"compilerOptions": { "paths": { "@/*": ["./src/*"] } }`.
- **Always the declaring file.** `@/shared/ui/text/text`, not `@/shared/ui`. The path documents the dependency.
- **No barrels.** See the next section: this is the rule most often broken "for convenience", and in React Native it costs real performance.

## No barrel files

A barrel is any file whose job is to re-export other modules. All of these are forbidden outside `src/app`:

```ts
// src/shared/ui/index.ts                 ❌ an index file
export * from '@/shared/ui/button/button'; // ❌ export * (also `export * as ui from`)
// src/shared/ui/ui-kit.ts                ❌ a re-export file under any other name
export { Button } from '@/shared/ui/button/button';
```

Import from the declaring file instead: `import { Button } from '@/shared/ui/button/button'`.

Why it matters in React Native and Expo, not just on the web:

- **Bundle size.** Metro bundles every module reachable from the import graph; a barrel makes everything it re-exports reachable from every importer. Expo's tree shaking is opt-in, production-only and keeps any module whose top-level code may have side effects (`StyleSheet.create`, `createMMKV`, a store's `create()`), which in an app is nearly all of them. The dead code ships in the Hermes bundle of the native binary.
- **Startup time.** With the CommonJS transform, `export { X } from '…'` becomes an eager `require()`. One import through a barrel evaluates every module behind it, and `_layout.tsx` files run at startup.
- **Require cycles.** A component inside the barrel that imports a sibling through the barrel creates a cycle; Metro warns `Require cycle:` and a value can be `undefined` at module init.
- **Dev loop and visibility.** Fast Refresh re-evaluates everything behind the barrel, and `@/shared/ui` hides which module a file really depends on, so boundary checks cannot see it.

Allowed: route files in `src/app` that re-export a screen or layout (`export { ClubListScreen as default } from '@/screens/…'`), and a wrapper re-exporting a **library** type its callers need (`export type { ImageProps } from 'expo-image'`). A third-party package with a barrel entry (lodash, icon packs) is imported only inside its wrapper, by subpath when the package offers one.

## The tree rule (file size)

A `.tsx` holds one component and stays under 150 lines (aim for 100). When it grows, branch instead of scrolling: extract children as sibling files in the same folder and make the parent pure composition.

```
club-card/
├── club-card.tsx          parent: layout + composition
├── club-card-header.tsx   child: one block, receives only the props it uses
└── club-card.styles.ts    the folder's styles, in the project's engine (createStyles(theme) with StyleSheet)
```

Extract when a JSX block has its own data or translations, when a second unrelated `useState` appears, when a `map()` body exceeds a few lines (make a row component), or when a branch renders a different thing (empty, error, detail). The data layer follows the same idea: one API function, one query, one mutation per file.

## Validate

```bash
# relative imports (expect no output)
grep -rnE "from '\.{1,2}/" src
# barrels: index files outside routes, export *, re-exports of app modules (expect no output)
find src -name 'index.ts*' -not -path 'src/app/*'
grep -rnE "export \* (as \w+ )?from" src
grep -rnE "export (type )?\{[^}]*\} from '(@/|\.)" src --exclude-dir=app
# loose files at a layer root, e.g. features/club/api/helpers.ts (expect no output)
find src/features -mindepth 3 -maxdepth 3 -type f -not -path '*/i18n/*'
# components not at <domain>/<entity>/<component>/<file> (expect no output)
find src/components -type f | awk -F/ 'NF != 6'
# the full set: naming, suffixes, entity folders, 150 lines
node <skill-dir>/validation/scripts/check-arch.mjs --only kebab-case,layer-suffix,entity-folder,no-barrel,no-relative-import,max-lines,named-exports
```

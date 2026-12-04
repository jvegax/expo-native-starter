---
name: expo-vega-arch-components
description: "Part of expo-vega-arch. Where a view component lives (components/<domain>/<entity>/<component>/ vs shared/ui/<name>/), the folder-per-component pattern with a styles file, splitting big components into sibling files, section components that own a child entity's query, hooks placement, and promoting code to shared. Open it before creating, moving or splitting a component."
---

# Components

## Who owns it?

| Put it in `components/<domain>/<entity>/<name>/` when | Put it in `shared/ui/<name>/` when |
| --- | --- |
| It renders a domain entity (`ClubCard`, `MemberRow`) | It knows nothing about any domain (`Button`, `Text`, `Card`, `Avatar`) |
| Its copy comes from the domain's translations | Its copy comes from props or the common namespace |
| Only this domain uses it | A second domain needs it, or it wraps a UI library (`List`, `Image`, `Icon`) |

Never move a domain component to `shared/`. Extract the generic part (a `Card` out of `ClubCard`), put that in `shared/ui`, and keep `ClubCard` in its domain using it.

## One folder per component

```
components/club/club/club-card/
├── club-card.tsx           export function ClubCard + export type ClubCardProps
├── club-card-header.tsx    child, imported only by files in this folder
└── club-card.styles.ts     export const createStyles = (theme) => StyleSheet.create({...})
```

- The folder name, the entry file and the component share a name. No `index.ts`.
- Props are a `type <Name>Props` exported next to the component. Reuse domain types (`Club`, `Pick<Club, 'name' | 'membersCount'>`) from `@/features/<d>/types/...`; never redeclare them.
- Styles sit in a sibling `.styles.ts`, built from theme tokens at module scope, so every instance shares one style object per theme.
- A component receives data and emits events (`onPress(club)`, `onPressIn(club)`). The screen decides what happens: navigation, prefetching, toasts.
- Loading, error and empty states go through one shared component (`shared/ui/async-state`), never hand-rolled per component.

## Split instead of growing

Aim for 100 lines per `.tsx`; 150 is the hard limit. Extract a child as a sibling file when:

- a JSX block has its own data needs or translation keys,
- a second, unrelated `useState` appears,
- a `map()` body is more than a few lines (make a row component),
- a branch renders a different thing (empty, error, detail).

Children receive exactly the props they use, not the whole entity.

## Section components

A screen owns the queries of its primary entity. A child entity on the same screen gets a section component in the child's entity folder that owns its own query and action buttons:

```
components/club/member/club-members-section/club-members-section.tsx
  → calls useMembersQuery(clubId), renders <List> of <MemberRow>, contains <InviteMemberButton>
```

The detail screen becomes `<ClubCard club />` + `<ClubMembersSection clubId />`, and the section can be dropped into another screen without copying fetching code. Name it `<parent>-<child>-section`.

## Hooks

| Hook | Home |
| --- | --- |
| Wraps `useQuery` / `useMutation` | `features/<d>/queries|mutations/<entity>/` (not `hooks/`) |
| Domain logic, no fetching (`useConfirmSignOut`, `useClubPermissions`) | `features/<d>/hooks/<entity>/use-<name>.ts` |
| Generic (`useDebouncedValue`, `useUncontrolledForm`) | `shared/hooks/use-<name>.ts` |
| Used by one component only | inline in that component's file, or a sibling file in its folder |

## Promoting to `shared/`

When a second domain needs something from a domain:

1. Move the generic part to `shared/<ui|hooks|utils|types>/<name>/` and strip domain knowledge (types become generic, copy comes from props).
2. Make the original domain consume the shared version.
3. Delete the old copy in the same change. Two versions is the outcome this architecture exists to prevent.

## Validate

```bash
# components not at components/<domain>/<entity>/<component>/<file> (expect no output)
find src/components -type f | awk -F/ 'NF != 6'
# component folders without an entry file named like the folder (expect no output)
for d in $(find src/components -mindepth 3 -maxdepth 3 -type d); do [ -f "$d/$(basename "$d").tsx" ] || echo "$d"; done
# .tsx files over 150 non-blank lines (expect no output)
find src -name '*.tsx' -exec awk 'NF{n++} END{if(n>150) print FILENAME": "n}' {} \;
# components importing another domain's components (expect no output)
for d in src/components/*/; do n=$(basename "$d"); grep -rnE "from '@/components/" "$d" | grep -v "@/components/$n/"; done
# shared/ui importing domain code (expect no output)
grep -rnE "from '@/(features|components|screens)/" src/shared/ui
# components touching the query client or fetching (expect no output)
grep -rnE "useQueryClient|(^|[^.a-zA-Z])fetch\(" src/components
```

Checker: `node <skill-dir>/validation/scripts/check-arch.mjs --only entity-folder,component-entry,max-lines,boundary`.

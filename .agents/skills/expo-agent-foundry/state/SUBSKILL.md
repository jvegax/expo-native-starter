---
name: expo-agent-foundry-state
description: "Part of expo-agent-foundry. Where each kind of state lives (server cache, local useState, shared client stores, forms), the store file pattern in features/<domain>/store/<entity>/, selectors, persistence through the shared storage wrapper, and where secrets go. Open it before adding a store, global state or persisted value."
---

# State

## Decide first

| State | Home |
| --- | --- |
| Anything that comes from the API | The query cache (`features/<d>/queries`). Never copy it into a store. |
| Used by one component or screen | `useState` / `useReducer` in that file |
| Shared across screens or features (session, filters to keep, multi-step drafts, preferences) | A store: `features/<d>/store/<entity>/<entity>.store.ts` |
| Derived from server data | `select` in the query, or compute during render |
| Must survive restarts | The store persisted through `shared/lib/storage` |
| App-wide UI preference read by a provider (appearance) | A store in `shared/stores/` (providers may not import features) |

The default store library is Zustand. The rules below hold for any store library: one store per file, in the entity folder, with exported selectors.

## Store file

```ts
// features/club/store/filters/club-filters.store.ts
type ClubFiltersState = { search: string; onlyMine: boolean };
type ClubFiltersActions = { setSearch: (search: string) => void; reset: () => void };

const initialState: ClubFiltersState = { search: '', onlyMine: false };

export const useClubFiltersStore = create<ClubFiltersState & ClubFiltersActions>()((set) => ({
  ...initialState,
  setSearch: (search) => set({ search }),
  reset: () => set(initialState),
}));

export const selectSearch = (state: ClubFiltersState) => state.search;
```

- Components select slices (`useClubFiltersStore(selectSearch)`), never the whole store.
- Exported selectors are the public contract. Other code reads through them, not through the state shape.
- Code outside React (the http token getter in `config/http.ts`) uses `useXStore.getState()` or `subscribe`.
- Filters that feed a query become part of its key: `useClubsQuery({ search })`.
- `store/` (with `types/`) is the only folder another feature or `config/` may import from a feature.

## Persistence and secrets

- Stores never import a storage engine. They use the wrapper in `shared/lib/storage/storage.ts`, which hides MMKV, SecureStore or AsyncStorage behind `get/set/remove`. Swapping the engine touches one file.
- Every key is declared once in `shared/constants/storage-keys.ts`. No string literals as keys.
- Secrets (tokens) go to secure storage through the same wrapper (a `SECRET_KEYS` set routes them to the keychain or keystore). A store that holds a secret does not use generic persistence middleware; it reads and writes through the wrapper by hand (reference: `features/auth/store/session/`).
- Synchronous storage (MMKV) means the store is hydrated before the first render: no loading flag or splash delay for persisted state.

## Validate

```bash
# stores only in *.store.ts files (expect no output; zustand/react/shallow is fine anywhere)
grep -rlE "from 'zustand(/middleware)?'" src | grep -v '\.store\.ts$'
# store files outside features/<d>/store/<entity>/ or shared/ (expect no output)
find src -name '*.store.ts' -not -path 'src/features/*/store/*/*' -not -path 'src/shared/*'
# storage engines only in the storage wrapper (expect only src/shared/lib/storage/...)
grep -rlE "from '(react-native-mmkv|expo-secure-store|@react-native-async-storage/async-storage)'" src
# storage keys as literals instead of the constants file (review the output)
grep -rnE "storage\.(get|set|remove)\('" src
```

Checker: `node <skill-dir>/validation/scripts/check-arch.mjs --only wrapped-import,layer-suffix`.

---
name: expo-agent-foundry-data-layer
description: "Part of expo-agent-foundry. The services / data layer inside features/<domain>: types and DTO mappers, one api function per endpoint over a shared http client, query key factories, queryOptions + hooks, mutation hooks that own cache updates, mocks behind the api seam, and the order to create them. Open it for any new endpoint, service, query, mutation, DTO or mock."
---

# Data layer (services)

Every network call travels the same path, one file per step, each in its entity folder:

```
screen ─► use<X>Query()        features/<d>/queries/<entity>/get-<x>.query.ts
            └─ <x>QueryOptions()   queryKey from <entity>.keys.ts
                 └─ get<X>()       features/<d>/api/<entity>/get-<x>.api.ts
                      └─ http.get  shared/lib/http/client.ts  (the only fetch in the app)
                      └─ to<X>()   features/<d>/types/<entity>/<entity>.mappers.ts (DTO → domain)
```

The default stack is TanStack Query v5 for server state and a small `fetch` facade for HTTP. Another client (Apollo, a generated SDK) fits the same slots: it is wrapped in `shared/lib/`, called only from `api/`, and screens still see hooks and domain types.

## Order of creation

1. **Types** `types/<entity>/<entity>.types.ts`: `ClubDto` (wire shape), `Club` (what the app uses), `UpdateClubInput`, list params. Add `<entity>.mappers.ts` (`toClub(dto)`, `toUpdateClubBody(input)`) only when wire and domain differ.
2. **API** `api/<entity>/<verb>-<entity>.api.ts`: one exported async function, no React, no cache.
3. **Keys** `queries/<entity>/<entity>.keys.ts`: a hierarchical key factory.
4. **Query** `queries/<entity>/get-<x>.query.ts`: `<x>QueryOptions()` plus `use<X>Query()`.
5. **Mutation** `mutations/<entity>/<verb>-<entity>.mutation.ts`: `use<Verb><Entity>Mutation()`, which updates the cache on success.

## The files

```ts
// api/club/get-clubs.api.ts
export async function getClubs(params: ClubListParams, signal?: AbortSignal): Promise<Paginated<Club>> {
  const page = await http.get<Paginated<ClubDto>>('/clubs', { params, signal });
  return mapPaginated(page, toClub);
}
```

```ts
// queries/club/club.keys.ts
export const clubKeys = {
  all: ['club'] as const,
  lists: () => [...clubKeys.all, 'list'] as const,
  list: (params: ClubListParams) => [...clubKeys.lists(), params] as const,
  detail: (id: Id) => [...clubKeys.all, 'detail', id] as const,
};
```

```ts
// queries/club/get-clubs.query.ts
export function clubsQueryOptions(params: ClubListParams = {}) {
  return queryOptions({ queryKey: clubKeys.list(params), queryFn: ({ signal }) => getClubs(params, signal) });
}
export function useClubsQuery(params?: ClubListParams) {
  return useQuery(clubsQueryOptions(params));
}
```

```ts
// mutations/club/update-club.mutation.ts
export function useUpdateClubMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateClub,
    onSuccess: (club) => {
      queryClient.setQueryData(clubKeys.detail(club.id), club);
      void queryClient.invalidateQueries({ queryKey: clubKeys.lists() });
    },
  });
}
```

## Rules

- **Only the http wrapper talks to the network.** No `fetch` or `axios` in features, components or screens. The wrapper adds the base URL, the auth header, JSON and typed errors; `config/http.ts` configures it at startup.
- **DTOs never leave `api/` and the mappers.** Screens and components see `Club`, so an API rename touches one mapper.
- **Reads forward `signal`**, so stale requests are cancelled.
- **`queryOptions()` is the unit of reuse.** The same object feeds `useQuery`, `prefetchQuery`, `setQueryData` and `getQueryData`. Screens never assemble keys or options.
- **Mutation hooks own cache consistency.** Components call `mutate(input, { onSuccess })` for UI reactions (toast, navigation) and never touch the query client.
- **A child change invalidates the parent** when the parent shows it (inviting a member invalidates `clubKeys.detail(clubId)` for `membersCount`).
- **Derived data** goes in `select`, not in components. Locale formatting is presentation: do it at render time.
- **Query defaults** (staleTime, retries, gcTime) live once in `config/query-client.ts`.

## Mocking before the backend exists

Keep the final signature in `api/` and delegate the body to one mock file per domain:

```ts
// api/session/sign-in.api.ts
export async function signIn(input: SignInInput): Promise<Session> {
  return mockSignIn(input); // REAL: return toSession(await http.post<SessionDto>('/auth/sign-in', { body: input }));
}
```

The mock lives in `features/<d>/utils/<entity>/mock-<thing>.ts`. Everything above `api/` is real code and does not change when the mock is deleted.

Fake entities come from one factory per entity, `features/<d>/utils/<entity>/<entity>.fixtures.ts` (`buildClub(overrides)`, `buildMembers(clubId, count)`), returning domain types. Mocks, tests and Storybook stories all use it, so fake data has one shape and changes in one place.

## Validate

```bash
# network only in the http wrapper (expect only src/shared/lib/http/...)
grep -rnE "(^|[^.a-zA-Z])fetch\(|from 'axios'" src
# data hooks only in queries/ and mutations/ (expect only those folders, config/ and providers/)
grep -rlE "\b(useQuery|useMutation|useInfiniteQuery|useQueryClient)\b" src | grep -vE "/(queries|mutations)/|^src/(config|providers|types)/"
# DTOs never reach views (expect no output)
grep -rnE "\w+Dto\b" src/screens src/components
# file names per layer (expect no output)
find src/features -path '*/api/*' -name '*.ts' -not -name '*.api.ts'
find src/features -path '*/queries/*' -name '*.ts' -not -name '*.query.ts' -not -name '*.keys.ts'
find src/features -path '*/mutations/*' -name '*.ts' -not -name '*.mutation.ts'
# one exported function per api file (prints files with more than one)
for f in $(find src/features -name '*.api.ts'); do c=$(grep -c "^export " "$f"); [ "$c" -gt 1 ] && echo "$f: $c exports"; done
```

Checker: `node <skill-dir>/validation/scripts/check-arch.mjs --only no-direct-fetch,wrapped-import,layer-suffix,entity-folder`.

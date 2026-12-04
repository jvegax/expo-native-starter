---
name: expo-agent-foundry-routes-screens
description: "Part of expo-agent-foundry. How src/app (Expo Router, SDK 58) stays a thin map of URLs, where screens and navigator layouts live (screens/<domain>/<entity>, screens/navigation), where a new route goes (in a tab, over the tabs, modal, sheet, drawer item, signed-out), protected routes, params and typed navigation. Open it for any new route, screen, layout, tab, modal or deep link."
---

# Routes and screens

## `src/app` is a map, not code

Expo Router turns every file under `src/app` into a route, and SDK 55+ templates already use `src/app`. Keep it boring: a route file has one of three shapes.

```tsx
// 1. Re-export a screen (most routes)
// src/app/(app)/(tabs)/clubs/index.tsx
export { ClubListScreen as default } from '@/screens/club/club/club-list-screen';
```

```tsx
// 2. Read params and pass them as props (dynamic routes)
// src/app/(app)/(tabs)/clubs/[clubId].tsx
import { useLocalSearchParams } from 'expo-router';

import { ClubDetailScreen } from '@/screens/club/club/club-detail-screen';

export default function ClubDetailRoute() {
  const { clubId } = useLocalSearchParams<{ clubId: string }>();
  return <ClubDetailScreen clubId={clubId} />;
}
```

```tsx
// 3. Re-export a navigator layout (any _layout.tsx except the root)
// src/app/(app)/(tabs)/clubs/_layout.tsx
export { SectionStackLayout as default } from '@/screens/navigation/section/section-stack-layout';

// Deep links to /clubs/1 get the list underneath (SDK 58: replaces initialRouteName).
export const unstable_settings = { anchor: 'index' };
```

The root `src/app/_layout.tsx` is the only route with a few more lines: it calls `bootstrap()` at module scope, wraps everything in `<AppProviders>` and renders the root navigator (see `config-bootstrap/SUBSKILL.md`).

Nothing else goes in `src/app`: no components, hooks, styles, state, queries or helpers. A non-route file placed there becomes a broken route.

## A typical route tree

```
src/app/
├── _layout.tsx                 bootstrap + providers + <RootNavigator/> (auth gate)
├── +not-found.tsx
├── (auth)/                     signed-out group: sign-in.tsx, sign-up.tsx
└── (app)/                      signed-in group: a Stack
    ├── _layout.tsx             → screens/navigation/app/app-stack-layout
    ├── details/[id].tsx        full-screen, pushed over the tabs
    ├── sheet.tsx               presentation: 'formSheet'
    └── (tabs)/                 NativeTabs (expo-router/native-tabs, stable since SDK 58)
        ├── _layout.tsx         → screens/navigation/tabs/app-tabs-layout
        ├── (home)/  _layout.tsx index.tsx
        └── clubs/   _layout.tsx index.tsx [clubId].tsx    each tab is its own Stack
```

Group folders `(name)` organize navigators without changing the URL.

## Where does a new route go?

| You want | Route file | Also |
| --- | --- | --- |
| A detail that keeps the tab bar | `(tabs)/<tab>/<name>.tsx` | nothing |
| A full-screen flow over the tabs | `(app)/<name>.tsx` | a `<Stack.Screen>` in the app stack layout if it needs options |
| A modal or sheet | `(app)/<name>.tsx` | `<Stack.Screen name options={{ presentation: 'modal' or 'formSheet' }}>` in the app stack layout |
| A new tab | `(tabs)/<tab>/{_layout.tsx,index.tsx}` | a `NativeTabs.Trigger` in the tabs layout (SDK 58 shows only declared tabs) |
| A drawer item | `(drawer)/<item>/{_layout.tsx,index.tsx}` | a `<Drawer.Screen>` in the drawer layout (only declared screens show) |
| A signed-out screen | `(auth)/<name>.tsx` | nothing |
| A screen for both states (terms) | `src/app/<name>.tsx`, outside both groups | a `<Stack.Screen>` in the root navigator |

## Navigator layouts live in `screens/navigation`

A layout that needs app state (the auth gate reads the session store, a tab bar reads translations) cannot live in `src/app` because routes may not import features. It goes to `screens/navigation/<navigator>/<name>-layout.tsx` and the route `_layout.tsx` re-exports it.

```tsx
// src/screens/navigation/root/root-navigator.tsx: the ONLY auth decision in the app
export function RootNavigator() {
  const isSignedIn = useSessionStore(selectIsSignedIn);
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
```

Signing in or out only changes the store; the guards swap the groups. No `router.replace` after sign in. In SDK 58 a failing guard renders a redirect (to the navigator's anchor or first accessible route, or to `redirectTo` if you set it).

Same folder for other navigation pieces that are views: custom drawer content, header buttons (`screens/navigation/section/header-menu-button.tsx`).

## Screens

`screens/<domain>/<entity>/<name>-screen.tsx`, exporting `<Name>Screen` and `<Name>ScreenProps`.

A screen is composition:
- calls the query hooks of its primary entity (`useClubQuery(clubId)`),
- renders components and section components (`<ClubCard>`, `<ClubMembersSection clubId>`),
- handles loading, error and empty states through one shared component,
- sets its header with `<Stack.Screen options={{ title }} />`,
- decides navigation with `const router = useRouter()` (SDK 58 prefers the hook over the module-level `router`) and complete typed hrefs: `router.push({ pathname: '/clubs/[clubId]', params: { clubId } })`.

A screen does not: fetch directly, hold styling beyond layout (`<entity>-screens.styles.ts`), import another screen, or contain a component that another screen could need (extract it to `components/`).

Screens may compose across domains. A child entity shown inside a screen (members of a club) gets a section component that owns its own query (see `components/SUBSKILL.md`), so the screen stays short.

## Validate

```bash
# routes: imports only from screens, providers, config, shared (expect no output)
grep -rnE "from '@/(features|components)/" src/app
# routes hold no state, data or styles (expect no output)
grep -rnE "useState|useEffect|useQuery|useMutation|StyleSheet\.create|className=" src/app
# route files longer than 20 lines (only the root _layout should come close)
find src/app -name '*.tsx' -exec awk 'NF{n++} END{if(n>20) print FILENAME": "n" lines"}' {} \;
# every screen file follows <name>-screen.tsx (navigation and styles excepted; expect no output)
find src/screens -type f -not -path '*/navigation/*' -not -name '*-screen*.tsx' -not -name '*.styles*.ts'
# the auth decision exists once (expect exactly one file)
grep -rl "<Stack.Protected" src
# SDK 58: no initialRouteName and no unstable native-tabs import left (expect no output; on SDK 54-57 the unstable path is still correct)
grep -rnE "initialRouteName|unstable-native-tabs" src
```

Checker: `node <skill-dir>/validation/scripts/check-arch.mjs --only route-thin,boundary,entity-folder,layer-suffix`.

---
name: expo-agent-foundry-storybook
description: "Part of expo-agent-foundry. OPTIONAL: applies only when the project already has Storybook for React Native (.rnstorybook/, @storybook/react-native) or the team decides to add it. Maps atomic design onto the src/ tree (Foundations, Atoms, Molecules, Templates in shared/, Organisms in components/, full Screens in screens/), sets up Storybook v10.4+ with entry-point swapping so the app bundle never contains it, shares the app's theme, i18n and query cache through decorators, renders full screens with seeded data and a router mock, and turns a design into atoms bottom-up while managing variants inside one component. Open it before writing a story, adding Storybook, or breaking a design into components."
---

# Storybook (optional)

**This sub-skill is opt-in.** Use it only when the project already has Storybook (a `.rnstorybook/` folder, or `@storybook/react-native` in `package.json`) or when the team asks to add it. Never install Storybook on your own initiative; every other sub-skill works without it.

With Storybook, the design system becomes browsable at every size: a token, a button, a domain card, a full screen with data. The rules below keep that catalog in sync with the source tree, so it scales with the app instead of rotting next to it.

## The story tree mirrors the source tree

| Level | What it is | Lives in | Story title |
| --- | --- | --- | --- |
| **Foundations** | Design tokens: colors, spacing, radii, typography | `shared/theme/tokens/<token>.stories.tsx` | `Foundations/Colors` |
| **Atoms** | The smallest generic view; no slots for other components | `shared/ui/<name>/` | `Atoms/Button` |
| **Molecules** | Atoms composed for one job, still domain-free | `shared/ui/<name>/` | `Molecules/ListRow` |
| **Templates** | Layout shells with slots, no content of their own | `shared/ui/screen`, `scroll-screen`, `form-scroll-screen` | `Templates/ScrollScreen` |
| **Organisms** | Views of one domain: cards, rows, section components | `components/<domain>/<entity>/<component>/` | `Organisms/Club/ClubCard` |
| **Screens** | Full screens, composed and fed with data | `screens/<domain>/<entity>/` | `Screens/Club/ClubDetail` |

- **The atomic level is a story title, never a folder.** There is no `shared/ui/atoms/`. When a `Badge` grows into a molecule, its title changes and not a single import does.
- **Organisms are the domain components.** Classic atomic design allows generic organisms; here anything generic stays in `shared/ui` as a molecule or template, and anything that knows a domain is an organism. That keeps title = folder, which the checker verifies.
- **Classifying inside `shared/ui`:** an atom renders React Native primitives or one wrapped library and at most `Text`/`Icon` (`Button`, `Text`, `Icon`, `Image`, `TextField`). A molecule composes several atoms into one job (`ListRow`, `ListSection`, `AsyncState`). A template is a layout shell that receives its content through `children` or slots (`Screen`, `ScrollScreen`).
- **One story file per component**, next to it: `club-card/club-card.stories.tsx`. Navigator layouts (`screens/navigation`) have no stories, and nothing in `src/app` may be a story: every file there is a route.

```
shared/ui/button/            components/club/club/club-card/       screens/club/club/
├── button.tsx               ├── club-card.tsx                     ├── club-detail-screen.tsx
├── button.styles.ts         ├── club-card-header.tsx              ├── club-detail-screen.stories.tsx
└── button.stories.tsx       ├── club-card.styles.ts               └── club-screens.styles.ts
                             └── club-card.stories.tsx
```

## Setup (Storybook for React Native v10.4+, v11 current)

```bash
npm create storybook@latest      # detects React Native: creates .rnstorybook/, wraps metro.config.js, adds scripts
# or by hand (dev dependencies; the app bundle never contains them):
npx expo install storybook @storybook/react-native -- --dev
```

Keep every `storybook` and `@storybook/*` package on the same major version. In v11, Actions, Backgrounds and Controls are built in (remove the old `@storybook/addon-ondevice-*` packages); optional device addons go in `deviceAddons` (`addons` before v11).

**Use entry-point swapping** (the default since v10.4). `STORYBOOK_ENABLED=true expo start` swaps the app's entry for `.rnstorybook/index.tsx`; without the variable the app runs normally with no Storybook code in the bundle. `src/app` gets no `storybook` route and stays a pure URL map. (The official alternative, an `app/storybook.tsx` route, puts Storybook inside the app's router and bundle; this skill does not use it.)

```json
{ "scripts": { "storybook": "STORYBOOK_ENABLED=true expo start", "storybook:ios": "STORYBOOK_ENABLED=true expo start --ios" } }
```

Everything Storybook needs lives at the project root, outside `src/`, so app code can never import it:

```
.rnstorybook/
├── main.ts                   which stories to load
├── preview.tsx               global decorators and parameters
├── index.tsx                 the entry swapped in by STORYBOOK_ENABLED: registers the UI root
├── storybook.requires.ts     generated: never edit by hand
├── decorators/
│   ├── with-theme.tsx        the app's theme objects, light or dark per story
│   ├── with-i18n.tsx         the app's i18n instance
│   └── with-query-client.tsx a fresh query cache per story, seeded by the story
└── mocks/
    └── expo-router.tsx       navigation mock so full screens render outside the router
```

```tsx
// .rnstorybook/index.tsx: it replaces expo-router/entry, so it must register the root component itself
import { view } from './storybook.requires'; // keep first: it installs Storybook's polyfills
import { AppRegistry } from 'react-native';
import { createMMKV } from 'react-native-mmkv';

const mmkv = createMMKV({ id: 'storybook' }); // remembers the last story; never the app's storage instance

const StorybookUIRoot = view.getStorybookUI({
  storage: {
    getItem: async (key) => mmkv.getString(key) ?? null,
    setItem: async (key, value) => mmkv.set(key, value),
  },
});

AppRegistry.registerComponent('main', () => StorybookUIRoot);

export default StorybookUIRoot;
```

A bare `export default` (the older in-app style) leaves the swapped app with "App entry not found". Use whatever key-value storage the project already has (AsyncStorage in the official template); without one, Storybook works but warns on every reload.

TypeScript's `include` globs skip dot-folders, so add `".rnstorybook/**/*.ts", ".rnstorybook/**/*.tsx"` to `tsconfig.json`; otherwise `tsc` never checks the decorators and the mock.

```ts
// .rnstorybook/main.ts: only the folders that hold views
import type { StorybookConfig } from '@storybook/react-native';

const main: StorybookConfig = {
  stories: [
    '../src/shared/**/*.stories.tsx',
    '../src/components/**/*.stories.tsx',
    '../src/screens/**/*.stories.tsx',
  ],
};

export default main;
```

## Decorators reuse the app, never copy it

A story must look exactly like the app, so decorators use the app's own theme objects, i18n instance and query library. They never define a second theme or translation setup.

```tsx
// .rnstorybook/preview.tsx
import type { Preview } from '@storybook/react-native';

import { withI18n } from './decorators/with-i18n';
import { withQueryClient } from './decorators/with-query-client';
import { withTheme } from './decorators/with-theme';

const preview: Preview = {
  decorators: [withQueryClient, withI18n, withTheme], // the last one is the outermost
  parameters: { theme: 'light' },                     // a story sets parameters: { theme: 'dark' }
};

export default preview;
```

```tsx
// .rnstorybook/decorators/with-theme.tsx
// Not @/providers/theme-provider: that one follows the system scheme; a story must force one.
import type { Decorator } from '@storybook/react-native';
import { View } from 'react-native';

import { ThemeContext } from '@/shared/theme/theme-context';
import { darkTheme, lightTheme } from '@/shared/theme/themes';

export const withTheme: Decorator = (Story, { parameters }) => {
  const theme = parameters.theme === 'dark' ? darkTheme : lightTheme;
  return (
    <ThemeContext.Provider value={theme}>
      <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
        <Story />
      </View>
    </ThemeContext.Provider>
  );
};
```

That decorator is the StyleSheet version, which is the starter's engine. With Unistyles, NativeWind, Uniwind, Tamagui or Restyle, `withTheme` switches the scheme through that engine's API instead (`UnistylesRuntime.setTheme`, `Uniwind.setTheme`, `TamaguiProvider`…). A class-name engine also needs `global.css` imported once in `preview.tsx`. See [`styling/SUBSKILL.md#6-storybook-sync`](../styling/SUBSKILL.md#6-storybook-sync).

```tsx
// .rnstorybook/decorators/with-i18n.tsx
import type { Decorator } from '@storybook/react-native';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '@/config/i18n/i18n'; // initializes on import: same namespaces, same typed keys

export const withI18n: Decorator = (Story) => (
  <I18nextProvider i18n={i18n}>
    <Story />
  </I18nextProvider>
);
```

```tsx
// .rnstorybook/decorators/with-query-client.tsx
import type { Decorator } from '@storybook/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

type Seed = (client: QueryClient) => void;

function StoryQueryClient({ seed, children }: { seed?: Seed; children: ReactNode }) {
  const [client] = useState(() => {
    const next = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    seed?.(next);
    return next;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export const withQueryClient: Decorator = (Story, { parameters }) => (
  <StoryQueryClient seed={parameters.seed as Seed | undefined}>
    <Story />
  </StoryQueryClient>
);
```

Storybook never runs `bootstrap()`, so the http client has no base URL and no request leaves the device: a query the story did not seed ends in its error state.

## Variants live inside one component

A new look is a new **variant value**, not a new component. Declare the values once, as a `const` array next to the component, so the type, the style map and the story controls share one source (the starter already does this for domain values: `MEMBER_ROLES` in `member.types.ts`):

```tsx
// shared/ui/button/button.tsx
export const BUTTON_VARIANTS = ['primary', 'secondary', 'ghost'] as const;
export const BUTTON_SIZES = ['md', 'sm'] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];
export type ButtonSize = (typeof BUTTON_SIZES)[number];

// a Record keyed by the union makes TypeScript fail until every variant is styled
const LABEL_COLOR: Record<ButtonVariant, ThemeColor> = { primary: 'onPrimary', secondary: 'text', ghost: 'primary' };
```

The variant styles sit in the component's `.styles.ts`, keyed by variant name (`styles[variant]`, `styles[size]`). The full rules (variant vs new component, slots over booleans) are in [`components/SUBSKILL.md`](../components/SUBSKILL.md#variants-not-copies).

## Writing stories

**An atom: every variant, every state, one file.**

```tsx
// shared/ui/button/button.stories.tsx
import type { Meta, StoryObj } from '@storybook/react-native';
import { View } from 'react-native';

import { BUTTON_SIZES, BUTTON_VARIANTS, Button } from '@/shared/ui/button/button';

const meta = {
  title: 'Atoms/Button',                    // first key of meta: the checker reads it
  component: Button,
  args: { label: 'Continue', variant: 'primary', size: 'md' },
  argTypes: {
    variant: { control: 'select', options: BUTTON_VARIANTS },
    size: { control: 'select', options: BUTTON_SIZES },
    onPress: { action: 'pressed' },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
export const Loading: Story = { args: { loading: true } };
export const Disabled: Story = { args: { disabled: true } };
export const LongLabel: Story = { args: { label: 'Accept the invitation and join the club' } };

// the whole matrix at a glance: review it in light and dark
export const AllVariants: Story = {
  render: (args) => (
    <View style={{ gap: 12, padding: 16 }}>
      {BUTTON_VARIANTS.flatMap((variant) =>
        BUTTON_SIZES.map((size) => <Button key={`${variant}-${size}`} {...args} variant={variant} size={size} label={`${variant} ${size}`} />),
      )}
    </View>
  ),
};
export const AllVariantsDark: Story = { ...AllVariants, parameters: { theme: 'dark' } };
```

**An organism: domain data comes from fixtures.** Fake entities are built by one factory per entity, `features/<domain>/utils/<entity>/<entity>.fixtures.ts`, shared by stories, tests and the `api/` mocks. Never write an inline `Club` literal in a story.

```ts
// features/club/utils/club/club.fixtures.ts
import type { Club } from '@/features/club/types/club/club.types';

export function buildClub(overrides: Partial<Club> = {}): Club {
  return { id: 'club-1', name: 'Harbour Rowing Club', description: null, membersCount: 24, createdAt: '2026-01-15T10:00:00Z', ...overrides };
}
```

A list builder sits in the same file as its entity (`buildMembers(clubId, count)` in `member.fixtures.ts`), so an empty list, one item and a long list are one argument apart.

```tsx
// components/club/club/club-card/club-card.stories.tsx
import type { Meta, StoryObj } from '@storybook/react-native';

import { ClubCard } from '@/components/club/club/club-card/club-card';
import { buildClub } from '@/features/club/utils/club/club.fixtures';

const meta = {
  title: 'Organisms/Club/ClubCard',
  component: ClubCard,
  args: { club: buildClub() },
  argTypes: { onPress: { action: 'pressed' } },
} satisfies Meta<typeof ClubCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithDescription: Story = { args: { club: buildClub({ description: 'Early sessions on weekdays.' }) } };
export const LongName: Story = { args: { club: buildClub({ name: 'The Very Long Name of a Historic Rowing and Sailing Club' }) } };
```

**A full screen: seed the cache with the same `queryOptions` the screen uses.** The screen receives its params as props (the route reads them, see `routes-screens/SUBSKILL.md`), so the story passes them as args. Seeding with `clubQueryOptions(id).queryKey` is type-checked by TanStack Query and can never drift from the screen's real key.

```tsx
// screens/club/club/club-detail-screen.stories.tsx
import type { Meta, StoryObj } from '@storybook/react-native';
import type { QueryClient } from '@tanstack/react-query';

import { clubQueryOptions } from '@/features/club/queries/club/get-club.query';
import { membersQueryOptions } from '@/features/club/queries/member/get-members.query';
import { buildClub } from '@/features/club/utils/club/club.fixtures';
import { buildMembers } from '@/features/club/utils/member/member.fixtures';
import { ClubDetailScreen } from '@/screens/club/club/club-detail-screen';

const club = buildClub();

const meta = {
  title: 'Screens/Club/ClubDetail',
  component: ClubDetailScreen,
  args: { clubId: club.id },
} satisfies Meta<typeof ClubDetailScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: {
    seed: (client: QueryClient) => {
      client.setQueryData(clubQueryOptions(club.id).queryKey, club);
      client.setQueryData(membersQueryOptions(club.id).queryKey, buildMembers(club.id, 8));
    },
  },
};
export const NoMembers: Story = {
  parameters: {
    seed: (client: QueryClient) => {
      client.setQueryData(clubQueryOptions(club.id).queryKey, club);
      client.setQueryData(membersQueryOptions(club.id).queryKey, buildMembers(club.id, 0));
    },
  },
};
export const Dark: Story = { ...Default, parameters: { ...Default.parameters, theme: 'dark' } };
```

Screen stories cover data states (default, empty, long content, dark). Loading and error belong to `shared/ui/async-state`, whose stories show them once for the whole app.

**Navigation inside screen stories.** Screens call `useRouter()` and render `<Stack.Screen options>`, which need Expo Router. Only in Storybook mode, Metro resolves `expo-router` to a mock that logs navigation as actions. This is this skill's pattern, not a Storybook feature:

```js
// metro.config.js: keep the project's own tweaks on `config`; the block below only runs with STORYBOOK_ENABLED=true
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const { withStorybook } = require('@storybook/react-native/withStorybook');

const config = getDefaultConfig(__dirname);
// … the project's own transformer / resolver changes …

const storybookConfig = withStorybook(config); // returns `config` untouched unless STORYBOOK_ENABLED=true

if (process.env.STORYBOOK_ENABLED === 'true') {
  const routerMock = path.resolve(__dirname, '.rnstorybook/mocks/expo-router.tsx');
  const appSource = path.resolve(__dirname, 'src') + path.sep;
  const upstream = storybookConfig.resolver.resolveRequest; // withStorybook's own resolver (entry swap)
  storybookConfig.resolver.resolveRequest = (context, moduleName, platform) =>
    moduleName === 'expo-router' && context.originModulePath.startsWith(appSource)
      ? { type: 'sourceFile', filePath: routerMock }
      : (upstream ?? context.resolveRequest)(context, moduleName, platform);
}

module.exports = storybookConfig;
```

- Only imports from `src/` get the mock; libraries in `node_modules` keep the real `expo-router`.
- `withStorybook` installs its own `resolveRequest`, which swaps the entry point. The mock wraps it and hands every other module to it, so the swap keeps working.

```tsx
// .rnstorybook/mocks/expo-router.tsx: add an export here when a story needs it; never change the screen
import { type ReactNode, useEffect } from 'react';
import { Pressable } from 'react-native';
import { action } from 'storybook/actions';

const log = (name: string) => (...args: unknown[]) => action(`router.${name}`)(...args);

export const router = { push: log('push'), replace: log('replace'), navigate: log('navigate'), back: log('back'), dismiss: log('dismiss'), setParams: log('setParams'), canGoBack: () => false };
export const useRouter = () => router;
export const useLocalSearchParams = () => ({});
export const useGlobalSearchParams = () => ({});
export const usePathname = () => '/';
export const useSegments = () => [];
export const useFocusEffect = (effect: () => void | (() => void)) => useEffect(effect, [effect]);

function Screen(_props: { name?: string; options?: object }) {
  return null; // headers are the navigator's job; the story shows the content
}
export const Stack = Object.assign(({ children }: { children?: ReactNode }) => <>{children}</>, { Screen });

export function Link({ href, children }: { href: unknown; children: ReactNode }) {
  return <Pressable onPress={() => action('Link')(href)}>{children}</Pressable>;
}
```

Verified with Storybook for React Native 11.0.1 and Expo SDK 58 on the iOS simulator: tapping a club in `Screens/Club/ClubList` logs `router.push` with `{ pathname: '/clubs/[clubId]', params }` in the Actions panel. The normal app bundle contains no Storybook module, and the Storybook bundle contains no module of the real `expo-router`. After upgrading Storybook or Expo, open one screen story to confirm the mock still applies.

## From a design to components, bottom-up

When a design arrives (a Figma screen, a screenshot), break it down before writing any screen code. Each step ends with a story, so the next step composes pieces already reviewed in isolation.

1. **Tokens.** Every color, spacing, radius and font in the design maps to a token in `shared/theme/tokens`. A value with no token is a design question, not a hex code in a style.
2. **Atoms.** Mark the smallest pieces. Search Storybook and `shared/ui` first: most are an existing atom or a **new variant** of one.
3. **Molecules and templates.** Group atoms that always appear together (icon + label + chevron = `ListRow`) and the page shell (`ScrollScreen`). Generic only: no domain words in names, props or copy.
4. **Organisms.** What is left knows the domain (`ClubCard`, `MemberRow`). It goes to `components/<domain>/<entity>/` and composes the shared pieces.
5. **Sections.** A child entity with its own data becomes a section component that owns its query (`ClubMembersSection`), with its own story seeded like a screen.
6. **Screen.** The screen story seeds the queries and renders the composition. If the screen needs new layout code beyond `*-screens.styles.ts`, a piece was missed in steps 2–5.

## Reuse and promotion

- **The catalog is the first search.** Before creating a view, browse Storybook and grep `title: '` in `src`. Two components that differ only in color or size are one component with a variant.
- **Promotion moves the story with the component.** When `components/club/.../club-badge` becomes generic (see `components/SUBSKILL.md`), the folder moves to `shared/ui/badge/`, its story moves with it, and its title changes from `Organisms/Club/ClubBadge` to `Atoms/Badge`. One component, one story file, always.
- **Stories are code.** They follow the folder's import rules (an organism's story may import its domain's fixtures; a `shared/ui` story uses inline generic data), use `@/` imports, stay under 150 lines, and are reviewed like any file.

## Validate

```bash
# Storybook never reaches app code (expect only *.stories.tsx files)
grep -rlE "from '(storybook|@storybook/)" src | grep -v '\.stories\.tsx$'
# stories only next to views; none in src/app, where they would become routes (expect no output)
find src -name '*.stories.tsx' | grep -vE '^src/(shared/(ui|theme)|components|screens)/' ; find src/app src/screens/navigation -name '*.stories.tsx'
# app code never imports the Storybook folder (expect no output)
grep -rn "rnstorybook" src
# reusable views without a story (prints the folders)
for d in src/shared/ui/*/ src/components/*/*/*/; do n=$(basename "$d"); [ -f "$d$n.stories.tsx" ] || echo "$d"; done
# all Storybook packages on one major version
grep -E '"(storybook|@storybook/[^"]+)"' package.json
```

The checker runs the Storybook rules automatically when `.rnstorybook/` exists: `node <skill-dir>/validation/scripts/check-arch.mjs --only story-location,story-title,story-coverage,wrapped-import`. To require stories for screens too, set `"storybook": { "require": ["shared/ui", "components", "screens"] }` in `agent-foundry.config.json`; `"storybook": false` turns the rules off.

---
name: expo-agent-foundry-styling
description: "Part of expo-agent-foundry. How styles, design tokens, themes and dark mode are organized whatever the styling engine: StyleSheet (the default for new projects), Unistyles, NativeWind, Uniwind, Tamagui, Restyle, styled-components, or a UI kit built on them. Detecting the engine already installed, the engine-agnostic contract (one token source, a theme facade, a sibling .styles.ts, variants keyed by name), the engine adapter table, and universal apps (React Native Web + iOS + Android from one codebase): Platform.select vs .web.tsx files, breakpoints, web-only states. Open it before writing or moving a style, adding a token or theme, touching dark mode, adding a styling or UI-kit library, or making a view work on web."
---

# Styling

The architecture does not depend on the styling library. A project keeps the engine it has, and the same rules decide where a color, a variant or a dark-mode switch lives. Only the syntax inside a handful of files changes.

## 1. Detect the engine first

Read `package.json` before writing any style. The installed engine wins: never add a second one and never migrate unless the team asks.

| `package.json` has | Engine | Also look for |
| --- | --- | --- |
| `react-native-unistyles` | Unistyles 3 | `unistyles.ts`, the Babel plugin in `babel.config.js` |
| `nativewind` 4.x | NativeWind 4 (Tailwind 3) | `tailwind.config.*`, `global.css`, `withNativeWind` in `metro.config.js` |
| `nativewind` 5.x + `react-native-css` | NativeWind 5 (Tailwind 4, CSS-first) | `global.css` with `@theme`, no Tailwind config |
| `uniwind` | Uniwind (Tailwind 4, CSS-first) | `global.css`, `withUniwindConfig` in `metro.config.js` |
| `tamagui` / `@tamagui/*` | Tamagui | `tamagui.config.ts` |
| `@shopify/restyle` | Restyle | `createTheme`, `createBox` |
| `styled-components` / `@emotion/native` | CSS-in-JS | a `DefaultTheme` augmentation |
| `@gluestack-ui/*`, `heroui-native`, a `components.json` | A UI kit on top of one of the above (usually NativeWind or Uniwind) | the CLI's output folder |
| none of these | **StyleSheet** | `StyleSheet.create` |

- **New project, or no engine installed: use StyleSheet** with the reference starter's `shared/theme` (`useStyles(createStyles)`). It adds no dependency, no Babel or Metro plugin to keep in step with each SDK upgrade, and nothing to configure for web: react-native-web turns `StyleSheet` into CSS classes. Typed themes come from plain TypeScript. Offer another engine only if the team asks for one.
- **Two engines installed:** the one `shared/ui` uses is the engine. Write new code only with it, set `"styling": { "engine": "<name>" }` in `agent-foundry.config.json`, and let the checker flag the other one as legacy. Migrate a folder only when the team schedules it.

## 2. The contract: identical in every engine

These five rules are the architecture. Section 3 shows how each engine satisfies them.

1. **One token source.** Colors, spacing, radii, sizes, typography, shadows and breakpoints have values in exactly one place. Every other place derives from it, and no file outside it contains a hex code, an `rgb()` or a magic number for spacing. Semantic names (`surface`, `textMuted`, `primary`, `onPrimary`) are what views use; the raw palette (`blue600`) is used only by the theme files.
2. **One theme facade.** `shared/theme/use-theme.ts` returns the current theme as typed values, whatever the engine. Views call it only for props that are not styles (`<Icon color>`, `<ActivityIndicator color>`, chart colors). The navigation theme (`shared/theme/navigation-theme.ts`) and Storybook's theme decorator read the same source.
3. **One style file per view, next to it.** `<name>.styles.ts` holds the engine's style definition: a `StyleSheet` factory, a Unistyles sheet, `tv()` class maps, `styled()` definitions. The filename is the same in every engine, so the tree, the checker and the stories never change. Screens keep layout in `<entity>-screens.styles.ts`. A route never styles anything.
4. **Variants keyed by name.** The values are declared once as a `const` array next to the component (`BUTTON_VARIANTS`), and every engine's style map is keyed by them and typed `Record<ButtonVariant, …>`, so a new variant fails `tsc` until it is styled (see [`components/SUBSKILL.md#variants-not-copies`](../components/SUBSKILL.md#variants-not-copies)).
5. **The engine has a few doors.** Its setup lives in `shared/theme/` (config, tokens, facade, global CSS), `providers/theme-provider.tsx` (anything that wraps the tree) and the project-root config files the engine requires (`babel.config.js`, `metro.config.js`, `tailwind.config.*`). Its styling API is imported only in `*.styles.ts`, `shared/theme/` and `shared/ui/`. Domain components use `shared/ui` atoms and their own `.styles.ts`.

Also:
- One scheme source. The light/dark decision is made in one place (the engine's adaptive mode, or `ThemeProvider` reading `useColorScheme()`), and a user override lives in one `shared/stores/` store that place reads.
- Runtime values only inline. `style={{ width: progress * 100 }}` and Reanimated styles are fine, and so are `style` arrays. A constant style object written inline in JSX is not: it belongs in the `.styles.ts`.

## 3. Engine adapters

What each layer file becomes. File names and locations are the same in every row; only the content differs.

| Engine | Token source | `<name>.styles.ts` holds | `use-theme.ts` returns | Setup |
| --- | --- | --- | --- | --- |
| **StyleSheet** (default) | `shared/theme/tokens/*.ts` → `themes.ts` | `export const createStyles = (theme: Theme) => StyleSheet.create({…})`, read with `useStyles(createStyles)` (one object per theme, cached) | `useContext(ThemeContext)` | `ThemeProvider` in `providers/` picks light/dark |
| **Unistyles 3** | same TS tokens and `themes.ts` | `export const styles = StyleSheet.create((theme, rt) => ({…}))` from `react-native-unistyles`; no `useStyles` (the engine updates styles without re-rendering) | `useUnistyles().theme`, which the Unistyles docs ask you to use sparingly | `shared/theme/unistyles.ts` calls `StyleSheet.configure({ themes, breakpoints, settings })` and augments `UnistylesThemes`; `package.json` `main` points at a root `index.ts` that imports `expo-router/entry`, then that file; the Babel plugin with `root: 'src'` |
| **NativeWind 4** | TS tokens; `tailwind.config` imports them; semantic colors are CSS variables that `themes.ts` builds with `vars()` | `tv()` / `cva()` class maps keyed by variant; one-line layout classes may stay inline in `className` | the TS theme for the current scheme | `shared/theme/global.css`, `withNativeWind(config, { input: './src/shared/theme/global.css' })`, the Babel preset, `nativewind-env.d.ts`; the provider applies `vars(theme)` on the root view |
| **NativeWind 5 / Uniwind** (CSS-first) | `shared/theme/global.css` (`@theme` and the light/dark variables) is the only place with values | `tv()` / `cva()` class maps | values read through the engine's CSS-variable hook (Uniwind: `useCSSVariable([...])`) | the engine's Metro wrapper pointing at `src/shared/theme/global.css`, imported once by the root layout |
| **Tamagui** | `shared/theme/tamagui.config.ts`, built from the TS token files | `styled(View, { name, variants: {…} as const, defaultVariants })` | Tamagui's `useTheme()`, wrapped | `TamaguiProvider` with `defaultTheme` in `providers/theme-provider.tsx`; module augmentation in `types/tamagui.d.ts` |
| **Restyle** | `themes.ts` via `createTheme`, from the TS tokens | `createRestyleComponent` / `createVariant` definitions; the variant values live in the theme under `shared/theme/variants/<component>.ts` | Restyle's `useTheme<Theme>()`, wrapped | Restyle's `ThemeProvider`; `Box` and `Text` created once in `shared/ui/box`, `shared/ui/text` |
| **styled-components / Emotion** | TS tokens and themes | `styled.View` / `styled(Pressable)` definitions | the library's `useTheme()`, wrapped | its `ThemeProvider` in `providers/`; `DefaultTheme` augmentation in `types/` |

A UI kit (gluestack-ui, React Native Reusables, HeroUI Native) follows its engine's row. Its CLI generates components into some `components/ui/` folder: move each one to `shared/ui/<name>/<name>.tsx` (rename a generated `index.tsx`, which this architecture forbids), and from then on it is your code. Point the kit's theme at the same tokens instead of keeping its defaults next to yours.

### The same Button, three engines

The component, its props and its `BUTTON_VARIANTS` array do not change. Only `button.styles.ts` and the line that reads it do.

```ts
// StyleSheet: shared/ui/button/button.styles.ts
export const createStyles = (theme: Theme) =>
  StyleSheet.create({
    base: { borderRadius: theme.radii.md, paddingHorizontal: theme.spacing.lg },
    primary: { backgroundColor: theme.colors.primary },
    secondary: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
    ghost: { backgroundColor: 'transparent' },
  } satisfies Record<'base' | ButtonVariant, ViewStyle>);
// button.tsx: const styles = useStyles(createStyles); style={[styles.base, styles[variant]]}
```

```ts
// Unistyles 3: shared/ui/button/button.styles.ts
import { StyleSheet } from 'react-native-unistyles';

export const styles = StyleSheet.create((theme) => ({
  base: {
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.lg,
    variants: {
      variant: {
        primary: { backgroundColor: theme.colors.primary },
        secondary: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        ghost: { backgroundColor: 'transparent' },
      } satisfies Record<ButtonVariant, object>,
    },
  },
}));
// button.tsx: styles.useVariants({ variant }); style={styles.base}
```

```ts
// NativeWind / Uniwind: shared/ui/button/button.styles.ts
import { tv } from 'tailwind-variants';

export const buttonStyles = tv({
  base: 'flex-row items-center justify-center rounded-md px-lg',
  variants: {
    variant: {
      primary: 'bg-primary active:bg-primary-pressed',
      secondary: 'bg-surface border border-border',
      ghost: 'bg-transparent',
    } satisfies Record<ButtonVariant, string>,
  },
  defaultVariants: { variant: 'primary' },
});
// button.tsx: className={buttonStyles({ variant })}
```

### Rules that apply only to class-name engines (NativeWind, Uniwind)

- **Only token classes.** Configure the colors as a replacement, not an extension (`theme.colors` in Tailwind 3; `--color-*: initial` before your colors in a Tailwind 4 `@theme`), so `bg-blue-500` does not exist and `bg-primary` does. Arbitrary values (`bg-[#1e40af]`, `p-[13px]`, `text-[17px]`) are raw values with extra steps: the checker flags them.
- **Dark mode through variables.** Semantic colors are CSS variables that change with the scheme, so `bg-surface` is right in both. Use `dark:` only for an exception that is not a color swap.
- **Where classes go.** A short layout list (`flex-1 gap-md`) may stay inline in JSX. Anything with variants, conditions or more than one line goes in `<name>.styles.ts` as a `tv()` / `cva()` map. Merging a caller's `className` goes through one `cn()` helper in `shared/theme/cn.ts` (`tailwind-merge`), never string concatenation.
- **`global.css` is setup, not a style file.** It holds the Tailwind directives, `@theme` and the theme variables. Component rules (`.card { … }`) do not go there.

## 4. Universal apps: web, iOS and Android from one codebase

With Expo Router and react-native-web, one `.tsx` renders on all three platforms. The layers stay the same: a web difference is handled at the lowest level that can hold it.

| The difference is | Do | Where |
| --- | --- | --- |
| Nothing (flex, tokens, text) | One style for every platform | `<name>.styles.ts` |
| One value (cursor, shadow syntax, padding) | `Platform.select({ web: …, default: … })` inside the style (`web:` / `native:` class variants in class-name engines) | `<name>.styles.ts` |
| Structure or behavior (hover card, native sheet vs web modal, a web-only library) | A platform file next to the base: `<name>.web.tsx` (or `.native.tsx`, `.ios.tsx`, `.android.tsx`) with the same export name and props | the same component folder |
| Layout per screen width | Breakpoint styles, read once | `<entity>-screens.styles.ts` or a `shared/ui` template (`screen`, content max width) |

- **Never branch on `Platform.OS` in JSX** of screens or domain components. Metro picks the platform file at build time, so the other platform's code is not in the bundle. A runtime `if` ships both.
- **A platform file is a full twin.** It exports the same name and takes the same props: `import type { ListRowProps } from '@/shared/ui/list-row/list-row'`. A type-only import is erased at build time, so it cannot load the other platform's file. If the two drift apart, it is two components.
- **Breakpoints are tokens** (`shared/theme/tokens/breakpoints.ts`, or `--breakpoint-*` in a CSS-first `@theme`), defined once and shared with the engine: Unistyles `breakpoints`, Tailwind `screens` and `md:`, Tamagui `media`. With StyleSheet, one hook `shared/theme/use-breakpoint.ts` (on `useWindowDimensions`) returns the current breakpoint name. Nothing else measures the window to choose a layout.
- **Hover, focus rings and cursors are the atom's job.** `shared/ui/button`, `list-row` and `text-field` style their web states once, so domain components get them for free and never handle them.
- **Web documents:** `src/app/+html.tsx` (static web output) holds document tags only (meta, the root background so there is no white flash). Global styles stay in `shared/theme`.
- **Check both targets:** `npx expo start --web` for the browser, and `npx expo export --platform web` before a release. A component with a `.web.tsx` twin gets a story or a manual check on both.

## 5. Adopting it in a project with styles everywhere

Keep the engine and migrate in this order, one domain per change:

1. **Collapse the values.** Gather every hex code and repeated spacing number into the engine's token source (`grep -rnE "#[0-9a-fA-F]{3,8}\b" src`). Name them by role. Duplicates and near-duplicates become one token.
2. **Add the facade.** Create `shared/theme/use-theme.ts` for the engine, and point the navigation theme and any `color=` props at it.
3. **Move definitions next to their view.** Inline style objects, `StyleSheet.create` in a component file, and long class lists go to `<name>.styles.ts`.
4. **Fold copies into variants.** `PrimaryButton` and `SecondaryButton` become one `Button` with `variant`, keyed as in section 3.
5. **Run the checker** (`--only raw-style-value,style-location,style-engine`) and fix the warnings domain by domain. Add folders still waiting to `ignore`.

## 6. Storybook sync

If the project has Storybook, its `withTheme` decorator switches the scheme through the same door the app uses, never with a second theme:

| Engine | `withTheme` does |
| --- | --- |
| StyleSheet, Restyle, styled-components, Tamagui | Wraps the story in the app's theme context or provider with the theme chosen by `parameters.theme` |
| Unistyles 3 | `UnistylesRuntime.setAdaptiveThemes(false)`, then `UnistylesRuntime.setTheme(parameters.theme)` (`setTheme` throws while adaptive themes are on) |
| NativeWind / Uniwind | Sets the scheme with the engine's API (`colorScheme.set`, `Uniwind.setTheme`) and imports `global.css` once in `.rnstorybook/preview.tsx` |

Foundations stories (`Foundations/Colors`, `Foundations/Spacing`) render the token source, so the catalog shows real values in every engine (see [`storybook/SUBSKILL.md`](../storybook/SUBSKILL.md)).

## Validate

```bash
# raw colors outside the token source (expect no output)
grep -rnE "['\"\`]#[0-9a-fA-F]{3,8}['\"\`]|rgba?\(|hsla?\(" src --include='*.ts' --include='*.tsx' | grep -v '^src/shared/theme/'
# Tailwind arbitrary values (class-name engines; expect no output)
grep -rnE "(^|[[:space:]\"'\`:])-?[a-z]+(-[a-z]+)*-\[[^]]+\]" src --include='*.tsx' --include='*.ts'
# style definitions outside a .styles.ts, shared/theme or providers (expect no output)
grep -rlE "StyleSheet\.create|\btv\(|\bcva\(|\bstyled[.(]" src --include='*.ts*' | grep -vE '\.styles(\.(web|native|ios|android))?\.ts$|^src/(shared/theme|providers)/'
# runtime Platform.OS branches in views (review each; prefer a platform file)
grep -rnE "Platform\.OS\s*===?\s*'web'" src/screens src/components
# which engines are installed (expect one)
node -e "const p=require('./package.json');const d={...p.dependencies,...p.devDependencies};console.log(['react-native-unistyles','nativewind','uniwind','tamagui','@shopify/restyle','styled-components','@emotion/native'].filter(n=>d[n]))"
```

Checker: `node <skill-dir>/validation/scripts/check-arch.mjs --only raw-style-value,style-location,style-engine,wrapped-import`. It reads the engine from `package.json`, or from `"styling": { "engine": "…" }` in `agent-foundry.config.json` when you need to choose one.

// Metro resolves `expo-router` here in Storybook mode (see metro.config.js).
// Add an export when a story needs it; never change the screen.
import { type ReactNode, useEffect } from 'react';
import { Pressable } from 'react-native';
import { action } from 'storybook/actions';

const log =
  (name: string) =>
  (...args: unknown[]) =>
    action(`router.${name}`)(...args);

export const router = {
  push: log('push'),
  replace: log('replace'),
  navigate: log('navigate'),
  back: log('back'),
  dismiss: log('dismiss'),
  setParams: log('setParams'),
  canGoBack: () => false,
};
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

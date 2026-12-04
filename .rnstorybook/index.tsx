// Swapped in for expo-router/entry when STORYBOOK_ENABLED=true (see metro.config.js), so it must
// register the root component itself, not just export it.
// Keep this import first: it sets up polyfills that must run before any other Storybook package loads.
import { view } from './storybook.requires';
import { AppRegistry } from 'react-native';
import { createMMKV } from 'react-native-mmkv';

// Remembers the last story between reloads. Its own MMKV instance: never the app's storage.
const mmkv = createMMKV({ id: 'storybook' });

const StorybookUIRoot = view.getStorybookUI({
  storage: {
    getItem: async (key) => mmkv.getString(key) ?? null,
    setItem: async (key, value) => mmkv.set(key, value),
  },
});

AppRegistry.registerComponent('main', () => StorybookUIRoot);

export default StorybookUIRoot;

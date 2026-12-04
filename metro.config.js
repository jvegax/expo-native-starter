// https://docs.expo.dev/guides/customizing-metro/
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const { withStorybook } = require('@storybook/react-native/withStorybook');

const config = getDefaultConfig(__dirname);

// EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH=1 (set by eas.json; any future eas update must set it too) makes the Expo CLI
// transform every module first and run the import/export pass once the whole graph is known. That
// pass is also where requires get inlined, and only then is it safe: it can skip modules with side
// effects because it sees the full graph. Without the flag, Metro would inline per file with no
// side-effect information (Expo leaves inlineRequires off by default for that reason).
const optimizeGraph = /^(1|true)$/i.test(process.env.EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH ?? '');

const getDefaultTransformOptions = config.transformer.getTransformOptions;

// Inline requires defer each module's evaluation to its first use, which shortens startup.
// The CLI only optimizes the graph for production bundles, so `options.dev` keeps development
// (expo start, dev builds) on the default, non-inlined output.
config.transformer.getTransformOptions = async (entryPoints, options, getDependenciesOf) => {
  const defaults = await getDefaultTransformOptions(entryPoints, options, getDependenciesOf);
  return {
    ...defaults,
    transform: {
      ...defaults.transform,
      inlineRequires: optimizeGraph && !options.dev,
    },
  };
};

// Storybook: a no-op unless STORYBOOK_ENABLED=true, which swaps expo-router/entry for .rnstorybook/index.tsx.
const storybookConfig = withStorybook(config);

// Screens call useRouter() and render <Stack.Screen>, which need a navigator. In Storybook mode only,
// app code (src/) gets .rnstorybook/mocks/expo-router.tsx instead, which logs navigation as actions.
if (process.env.STORYBOOK_ENABLED === 'true') {
  const routerMock = path.resolve(__dirname, '.rnstorybook/mocks/expo-router.tsx');
  const appSource = path.resolve(__dirname, 'src') + path.sep;
  const upstream = storybookConfig.resolver.resolveRequest;
  storybookConfig.resolver.resolveRequest = (context, moduleName, platform) =>
    moduleName === 'expo-router' && context.originModulePath.startsWith(appSource)
      ? { type: 'sourceFile', filePath: routerMock }
      : (upstream ?? context.resolveRequest)(context, moduleName, platform);
}

module.exports = storybookConfig;

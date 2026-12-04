#!/usr/bin/env node
// expo-agent-foundry architecture checker. Zero dependencies, Node 18+.
//
//   node check-arch.mjs                      check ./src of the current project
//   node check-arch.mjs --root ../app        another project
//   node check-arch.mjs --json               machine-readable output
//   node check-arch.mjs --strict             warnings also fail (exit 1)
//   node check-arch.mjs --only boundary,wrapped-import
//
// Optional config: agent-foundry.config.json at the project root (see validation/SUBSKILL.md).
// Exit code: 0 when there is no error, 1 otherwise.
import fs from 'node:fs';
import path from 'node:path';

// ---------- options ----------
const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const option = (name) => {
  const index = argv.indexOf(`--${name}`);
  return index === -1 ? undefined : argv[index + 1];
};
const root = path.resolve(option('root') ?? process.cwd());
const configPath = path.join(root, option('config') ?? 'agent-foundry.config.json');
const userConfig = fs.existsSync(configPath) ? JSON.parse(fs.readFileSync(configPath, 'utf8')) : {};

const STYLE_FILE = /\.styles(\.(ios|android|web|native))?\.ts$/;
const STYLE_DOORS = ['**/*.styles.ts', '**/*.styles.*.ts', 'shared/theme/**', 'shared/ui/**', 'providers/**', 'config/**'];

// Styling engines, in detection order (see styling/SUBSKILL.md). StyleSheet is the default when none is installed.
const ENGINES = {
  unistyles: ['react-native-unistyles'],
  nativewind: ['nativewind', 'react-native-css'],
  uniwind: ['uniwind'],
  tamagui: ['tamagui', '@tamagui'],
  restyle: ['@shopify/restyle'],
  'styled-components': ['styled-components'],
  emotion: ['@emotion/native', '@emotion/react'],
};
const engineOf = (spec) =>
  Object.keys(ENGINES).find((engine) => ENGINES[engine].some((m) => spec === m || spec.startsWith(`${m}/`)));

function detectStyling(userStyling) {
  let deps = {};
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    deps = { ...pkg.dependencies, ...pkg.devDependencies };
  } catch {}
  const installed = Object.keys(ENGINES).filter((engine) => Object.keys(deps).some((dep) => engineOf(dep) === engine));
  const engine = userStyling?.engine ?? (installed.length <= 1 ? (installed[0] ?? 'stylesheet') : null);
  return { engine, installed };
}

const DEFAULT_WRAPPED = [
  { modules: ['@legendapp/list'], allow: ['shared/ui/list/**'], use: '<List> from @/shared/ui/list/list' },
  { modules: ['react-native'], names: ['FlatList', 'SectionList', 'VirtualizedList'], allow: ['shared/ui/list/**'], use: '<List> from @/shared/ui/list/list' },
  { modules: ['expo-image'], allow: ['shared/ui/image/**'], use: '<Image> from @/shared/ui/image/image' },
  { modules: ['react-native'], names: ['Image', 'ImageBackground'], allow: ['shared/ui/image/**'], use: '<Image> from @/shared/ui/image/image' },
  { modules: ['react-native', 'react-native-gesture-handler'], names: ['TextInput'], allow: ['shared/ui/text-field/**'], use: '<TextField> from @/shared/ui/text-field/text-field' },
  { modules: ['react-native'], names: ['KeyboardAvoidingView'], allow: [], use: '<FormScrollScreen> from @/shared/ui/form-scroll-screen/form-scroll-screen' },
  { modules: ['react-native-keyboard-controller'], allow: ['shared/ui/**', 'providers/**'], use: 'a @/shared/ui wrapper' },
  { modules: ['expo-symbols'], allow: ['shared/ui/icon/**'], use: '<Icon> from @/shared/ui/icon/icon' },
  { modules: ['react-native-mmkv', 'expo-secure-store', '@react-native-async-storage/async-storage'], allow: ['shared/lib/storage/**'], use: 'storage / persistStorage from @/shared/lib/storage/storage' },
  { modules: ['axios', 'ky', 'ofetch'], allow: ['shared/lib/http/**'], use: 'http from @/shared/lib/http/client' },
  { modules: ['zustand', 'zustand/middleware'], exact: true, allow: ['**/*.store.ts'], use: 'a *.store.ts file (useShallow from zustand/react/shallow is fine anywhere)' },
  { modules: ['@tanstack/react-query'], names: ['useQuery', 'useQueries', 'useInfiniteQuery', 'useSuspenseQuery', 'useSuspenseInfiniteQuery', 'useMutation', 'useQueryClient'], allow: ['features/*/queries/**', 'features/*/mutations/**', 'providers/**', 'config/**'], use: 'a use<X>Query / use<Verb><Entity>Mutation hook from @/features/<domain>/queries|mutations' },
  { modules: ['@tanstack/react-query-persist-client', '@tanstack/query-async-storage-persister'], allow: ['config/**', 'providers/**'], use: 'the persister in @/config and the provider in @/providers' },
  { modules: ['i18next', 'expo-localization'], exact: true, allow: ['config/i18n/**'], use: 'useTranslation from react-i18next, or @/config/i18n/i18n' },
  { modules: ['expo-constants'], allow: ['config/**'], use: 'env from @/config/env' },
  { modules: ['expo-router/drawer', 'expo-router/native-tabs', 'expo-router/unstable-native-tabs'], allow: ['screens/navigation/**'], use: 'a navigator layout in @/screens/navigation/<navigator>/' },
  { modules: ['storybook', '@storybook/react-native', '@storybook/react'], allow: ['**/*.stories.tsx'], use: 'a *.stories.tsx file next to the view (Storybook never reaches app code)' },
  // styling engine APIs: setup in shared/theme + providers, definitions in *.styles.ts and shared/ui (Tamagui is a UI kit: its primitives are fine anywhere)
  { modules: ['react-native-unistyles', 'nativewind', 'uniwind', '@shopify/restyle', 'styled-components', '@emotion/native', '@emotion/react', 'tailwind-variants', 'class-variance-authority', 'tailwind-merge'], allow: STYLE_DOORS, use: 'a sibling *.styles.ts, or useTheme from @/shared/theme/use-theme for non-style props' },
];

const config = {
  src: option('src') ?? userConfig.src ?? 'src',
  maxTsxLines: userConfig.maxTsxLines ?? 150,
  maxRouteLines: userConfig.maxRouteLines ?? 20,
  wrapped: [...(userConfig.replaceWrapped ? [] : DEFAULT_WRAPPED), ...(userConfig.wrapped ?? [])],
  fetchAllow: userConfig.fetchAllow ?? ['shared/lib/http/**'],
  envAllow: userConfig.envAllow ?? ['config/**', 'types/**'],
  ignore: userConfig.ignore ?? [],
  disable: userConfig.disable ?? [],
  // Storybook rules run only when the project has Storybook (.rnstorybook/) or the config opts in.
  storybook:
    userConfig.storybook === false
      ? null
      : userConfig.storybook || fs.existsSync(path.join(root, '.rnstorybook'))
        ? { require: userConfig.storybook?.require ?? ['shared/ui', 'components'] }
        : null,
};
config.styling = detectStyling(userConfig.styling);
config.rawValueAllow = userConfig.styling?.rawValueAllow ?? ['shared/theme/**'];
const only = option('only')?.split(',');
const enabled = (rule) => !config.disable.includes(rule) && (!only || only.includes(rule));

// ---------- helpers ----------
const globToRegExp = (glob) =>
  new RegExp(
    `^${glob
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*\//g, '\u0000')
      .replace(/\*\*/g, '\u0001')
      .replace(/\*/g, '[^/]*')
      .replace(/\u0000/g, '(?:.*/)?')
      .replace(/\u0001/g, '.*')}$`,
  );
const matchesAny = (rel, globs) => globs.some((glob) => globToRegExp(glob).test(rel));
const isStory = (rel) => /\.stories\.tsx$/.test(rel);
const pascal = (kebab) => kebab.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
const stripExt = (p) => p.replace(/\.(d\.ts|tsx?|jsx?|json)$/, '');
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ROUTE_NAME = /^(?:_layout|\+[a-z-]+|\[\.{0,3}[A-Za-z0-9_]+\]|\([a-z0-9-]+\)|[a-z0-9]+(?:-[a-z0-9]+)*)$/;

const srcDir = path.join(root, config.src);
if (!fs.existsSync(srcDir)) {
  console.error(`check-arch: no "${config.src}/" folder in ${root}. Pass --root <project> or --src <dir>.`);
  process.exit(2);
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

// Layer of a path relative to src ("features/club/api/club/get-clubs.api.ts").
function layerOf(rel) {
  const seg = rel.split('/');
  const [top] = seg;
  if (['screens', 'components', 'features'].includes(top)) {
    return { layer: top, domain: seg[1], sub: seg[2], rel, seg };
  }
  if (['app', 'shared', 'config', 'providers', 'types'].includes(top)) return { layer: top, rel, seg };
  return { layer: 'other', rel, seg };
}

// Removes comments but keeps line numbers (strings are left alone; good enough for import scanning).
function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}

function lineAt(code, index) {
  return code.slice(0, index).split('\n').length;
}

function parseImports(code) {
  const imports = [];
  const patterns = [
    /\b(?:import|export)\s+(type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g,
    /\bimport\s+['"]([^'"]+)['"]/g,
    /\b(?:import|require)\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];
  for (const match of code.matchAll(patterns[0])) {
    const clause = match[2];
    const braces = clause.match(/\{([\s\S]*)\}/);
    const names = braces
      ? braces[1]
          .split(',')
          .map((part) => part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim())
          .filter(Boolean)
      : [];
    imports.push({ spec: match[3], names, line: lineAt(code, match.index), typeOnly: Boolean(match[1]) });
  }
  for (const pattern of patterns.slice(1)) {
    for (const match of code.matchAll(pattern)) {
      imports.push({ spec: match[1], names: [], line: lineAt(code, match.index), typeOnly: false });
    }
  }
  return imports;
}

// ---------- rules ----------
const findings = [];
const report = (rule, severity, file, line, message) => {
  if (enabled(rule)) findings.push({ rule, severity, file, line, message });
};

const isEnvOrApp = (target) => ['config/env', 'config/app'].includes(stripExt(target.rel));

function boundaryViolation(from, target) {
  const t = target.layer;
  switch (from.layer) {
    case 'app':
      if (t === 'features' || t === 'components') return 'routes render a screen from @/screens; they never import features or components';
      return null;
    case 'screens':
      if (t === 'app' || t === 'providers') return 'screens never import routes or providers';
      if (t === 'config' && !isEnvOrApp(target)) return 'screens read only @/config/env and @/config/app';
      if (t === 'screens' && target.domain !== from.domain) return "a screen never imports another domain's screens folder";
      if (t === 'screens' && /-screen$/.test(stripExt(target.rel)) && stripExt(target.rel) !== from.rel.replace(/\.stories\.tsx$/, '')) return 'a screen never imports another screen; move the shared part to a component or @/shared/ui';
      return null;
    case 'components':
      if (t === 'app' || t === 'providers' || t === 'screens') return 'components never import routes, providers or screens';
      if (t === 'components' && target.domain !== from.domain) return `components/${from.domain} may import only its own domain's components; a generic one belongs in @/shared/ui`;
      if (t === 'config' && !isEnvOrApp(target)) return 'components read only @/config/env and @/config/app';
      return null;
    case 'features':
      if (['app', 'providers', 'screens', 'components'].includes(t)) return 'features hold data and logic: they never import routes, providers or views';
      if (t === 'features' && target.domain !== from.domain && !['types', 'store'].includes(target.sub)) return `another feature exposes only its types/ and store/ (got features/${target.domain}/${target.sub})`;
      if (t === 'config' && !isEnvOrApp(target)) return 'features read only @/config/env and @/config/app';
      return null;
    case 'shared':
      if (t !== 'shared' && !(t === 'config' && isEnvOrApp(target)) && t !== 'other') return 'shared/ knows nothing about the app: it imports only shared/, @/config/env and @/config/app';
      return null;
    case 'providers':
      if (['features', 'components', 'screens', 'app'].includes(t)) return 'providers use only config/ and shared/';
      return null;
    case 'config':
      if (['app', 'screens', 'components'].includes(t)) return 'config/ is the composition root: it never imports routes or views';
      if (t === 'features' && !['i18n', 'store'].includes(target.sub)) return 'config/ may import only a feature\'s i18n/ and store/';
      return null;
    case 'types':
      if (['app', 'screens', 'components'].includes(t)) return 'ambient types never import routes or views';
      return null;
    default:
      return null;
  }
}

const SUFFIX = {
  api: { re: /\.api\.ts$/, hint: '<verb>-<entity>.api.ts', severity: 'error' },
  queries: { re: /\.(query|keys)\.ts$/, hint: 'get-<x>.query.ts or <entity>.keys.ts', severity: 'error' },
  mutations: { re: /\.mutation\.ts$/, hint: '<verb>-<entity>.mutation.ts', severity: 'error' },
  store: { re: /\.(store|storage)\.ts$/, hint: '<entity>.store.ts', severity: 'error' },
  hooks: { re: /^use-[a-z0-9-]+\.tsx?$/, hint: 'use-<name>.ts', severity: 'error' },
  types: { re: /(\.(types|mappers|schema)|-error)\.ts$/, hint: '<entity>.types.ts or <entity>.mappers.ts', severity: 'warning' },
};

const files = walk(srcDir)
  .map((full) => ({ full, rel: path.relative(srcDir, full).split(path.sep).join('/') }))
  .filter(({ rel }) => !matchesAny(rel, config.ignore));
const shown = (rel) => `${config.src}/${rel}`;

for (const { full, rel } of files) {
  const info = layerOf(rel);
  const base = path.basename(rel);
  const isCode = /\.(tsx?|jsx?)$/.test(base);
  const isDts = base.endsWith('.d.ts');
  const name = base.split('.')[0];

  // naming: kebab-case files and folders (route files follow Expo Router's syntax)
  if (info.layer === 'app') {
    info.seg.forEach((part, i) => {
      const stem = i === info.seg.length - 1 ? part.replace(/(\.(ios|android|web|native))?\.(tsx?|jsx?)$/, '') : part;
      if (!ROUTE_NAME.test(stem)) report('kebab-case', 'error', shown(rel), 1, `route segment "${part}" is not kebab-case or Expo Router syntax`);
    });
  } else if (!/\.(png|jpe?g|svg|ttf|otf|gif|webp|md)$/.test(base)) {
    info.seg.forEach((part, i) => {
      const stem = i === info.seg.length - 1 ? name : part;
      if (!KEBAB.test(stem)) report('kebab-case', 'error', shown(rel), 1, `"${part}" is not kebab-case`);
    });
  }

  // structure: barrels and entity folders
  if (/^index\.(tsx?|jsx?)$/.test(base) && info.layer !== 'app') {
    report('no-barrel', 'error', shown(rel), 1, 'no index files outside src/app: import every module by its own path');
  }
  if (info.layer === 'features') {
    if (info.seg.length === 3) {
      report('entity-folder', 'error', shown(rel), 1, `loose file in features/${info.domain}/: put it in <layer>/<entity>/`);
    } else if (info.seg.length === 4 && info.sub !== 'i18n') {
      report('entity-folder', 'error', shown(rel), 1, `features/${info.domain}/${info.sub}/ holds entity folders, not files: move it to ${info.sub}/<entity>/${base}`);
    } else if (info.seg.length > 5) {
      report('entity-folder', 'warning', shown(rel), 1, 'nested deeper than features/<domain>/<layer>/<entity>/<file>');
    }
    const suffix = SUFFIX[info.sub];
    if (suffix && isCode && info.seg.length === 5 && !suffix.re.test(base)) {
      report('layer-suffix', suffix.severity, shown(rel), 1, `files in ${info.sub}/ are named ${suffix.hint}`);
    }
  }
  if (info.layer === 'components') {
    if (info.seg.length !== 5) {
      report('entity-folder', 'error', shown(rel), 1, 'components live at components/<domain>/<entity>/<component>/<file>');
    } else {
      const folder = info.seg[3];
      if (!fs.existsSync(path.join(path.dirname(full), `${folder}.tsx`))) {
        report('component-entry', 'warning', shown(rel), 1, `component folder "${folder}/" has no ${folder}.tsx entry file`);
      }
      if (isCode && !base.endsWith('.tsx') && !STYLE_FILE.test(base)) {
        report('layer-suffix', 'warning', shown(rel), 1, 'a component folder holds .tsx views and a .styles.ts; hooks and helpers go to features/<domain>/hooks|utils');
      }
    }
  }
  if (info.layer === 'screens') {
    if (info.seg.length !== 4) {
      report('entity-folder', 'error', shown(rel), 1, 'screens live at screens/<domain>/<entity>/<name>-screen.tsx');
    } else if (info.domain !== 'navigation' && isCode && !/(-screen(\.(ios|android|web|native))?\.tsx|-screen\.stories\.tsx)$/.test(base) && !STYLE_FILE.test(base)) {
      report('layer-suffix', 'warning', shown(rel), 1, 'screens/<domain>/ holds *-screen.tsx, *-screen.stories.tsx and *.styles.ts only; child views go to components/');
    }
  }

  // storybook: stories sit next to the view they render, and every view has one
  if (isStory(rel)) {
    const where = /^(shared\/(ui|theme)|components|screens)\//.test(rel) && info.domain !== 'navigation';
    if (!where) report('story-location', 'error', shown(rel), 1, 'stories live next to a view: shared/ui, shared/theme, components/<d>/<e>/<c>/ or screens/<d>/<e>/ (never src/app, where any file is a route)');
  } else if (config.storybook && base.endsWith('.tsx') && !/\.(ios|android|web|native)\.tsx$/.test(base)) {
    const story = full.replace(/\.tsx$/, '.stories.tsx');
    const required = config.storybook.require;
    const entry =
      (info.layer === 'shared' && info.seg[1] === 'ui' && info.seg.length === 4 && base === `${info.seg[2]}.tsx` && required.includes('shared/ui')) ||
      (info.layer === 'components' && info.seg.length === 5 && base === `${info.seg[3]}.tsx` && required.includes('components')) ||
      (info.layer === 'screens' && info.domain !== 'navigation' && base.endsWith('-screen.tsx') && required.includes('screens'));
    if (entry && !fs.existsSync(story)) {
      report('story-coverage', 'warning', shown(rel), 1, `no ${path.basename(story)}: every reusable view has a story (see storybook/SUBSKILL.md)`);
    }
  }

  if (!isCode) continue;
  const raw = fs.readFileSync(full, 'utf8');
  const code = stripComments(raw);
  const imports = parseImports(code);

  // imports: alias, boundaries, wrapped libraries
  for (const imp of imports) {
    if (/^\.{1,2}\//.test(imp.spec)) {
      report('no-relative-import', 'error', shown(rel), imp.line, `"${imp.spec}": import through the @/ alias`);
      continue;
    }
    if (imp.spec.startsWith('@/')) {
      const target = layerOf(imp.spec.slice(2));
      const violation = boundaryViolation(info, target);
      if (violation) report('boundary', 'error', shown(rel), imp.line, `"${imp.spec}": ${violation}`);
      continue;
    }
    if (isDts) continue;
    for (const wrap of config.wrapped) {
      const moduleHit = wrap.modules.some((m) => imp.spec === m || (!wrap.exact && imp.spec.startsWith(`${m}/`)));
      if (!moduleHit || matchesAny(rel, wrap.allow)) continue;
      const names = wrap.names ? imp.names.filter((n) => wrap.names.includes(n)) : null;
      if (names && names.length === 0) continue;
      if (imp.typeOnly && !wrap.names) continue;
      const what = names ? `${names.join(', ')} from "${imp.spec}"` : `"${imp.spec}"`;
      report('wrapped-import', 'error', shown(rel), imp.line, `${what} is wrapped: use ${wrap.use}`);
    }
  }

  // styling: one engine, definitions in *.styles.ts, values only from the token source
  if (!isDts) {
    const { engine } = config.styling;
    for (const imp of imports) {
      const used = engineOf(imp.spec);
      if (engine && used && used !== engine) {
        report('style-engine', 'warning', shown(rel), imp.line, `"${imp.spec}" is ${used}, but this project styles with ${engine}: write new code with ${engine} (see styling/SUBSKILL.md)`);
      }
    }
    const styleDoor = STYLE_FILE.test(base) || /^(shared\/theme|providers)\//.test(rel) || isStory(rel);
    if (!styleDoor) {
      const specs = imports.map((imp) => imp.spec);
      const definers = [/\bStyleSheet\.create\s*\(/g];
      if (specs.some((spec) => /^(tailwind-variants|class-variance-authority)$/.test(spec))) definers.push(/\b(?:tv|cva)\s*\(/g);
      if (specs.some((spec) => /^(styled-components|@emotion\/native|tamagui|@tamagui\/)/.test(spec))) definers.push(/\bstyled\s*(?:\.\w+|\()/g);
      for (const re of definers) {
        for (const match of code.matchAll(re)) {
          report('style-location', 'warning', shown(rel), lineAt(code, match.index), `style definition outside a .styles.ts: move it to ${base.replace(/(\.(ios|android|web|native))?\.tsx?$/, '.styles.ts')}`);
        }
      }
    }
    if (!matchesAny(rel, config.rawValueAllow) && !isStory(rel)) {
      for (const match of code.matchAll(/(['"`])(#[0-9a-fA-F]{3,8}|(?:rgba?|hsla?)\([^'"`]*\))\1/g)) {
        report('raw-style-value', 'warning', shown(rel), lineAt(code, match.index), `raw color ${match[2]}: add a token in shared/theme and use its semantic name`);
      }
      for (const match of code.matchAll(/(?:^|[\s"'`:])(-?(?!(?:data|aria|group|peer|supports|has|not|nth)-)[a-z]+(?:-[a-z]+)*-\[[^\]\s]+\])/gm)) {
        report('raw-style-value', 'warning', shown(rel), lineAt(code, match.index), `arbitrary class ${match[1]}: use a token class (see styling/SUBSKILL.md)`);
      }
    }
  }

  // barrels by syntax
  for (const match of code.matchAll(/\bexport\s+\*\s+(?:as\s+\w+\s+)?from\b/g)) {
    report('no-barrel', 'error', shown(rel), lineAt(code, match.index), 'no "export * from": import each module by its own path');
  }
  // a file that re-exports app modules is a barrel whatever its name (routes re-export screens by design)
  if (info.layer !== 'app' && !isDts) {
    for (const match of code.matchAll(/\bexport\s+(?:type\s+)?\{[^}]*\}\s*from\s*['"]((?:@\/|\.{1,2}\/)[^'"]+)['"]/g)) {
      report('no-barrel', 'error', shown(rel), lineAt(code, match.index), `re-exports "${match[1]}": import it from its declaring file instead`);
    }
  }

  // story titles mirror the tree: Foundations/Atoms/Molecules/Templates (shared), Organisms/<Domain> (components), Screens/<Domain> (screens)
  if (isStory(rel)) {
    const title = code.match(/\btitle\s*:\s*['"`]([^'"`]+)['"`]/)?.[1];
    const expected =
      info.layer === 'components' ? new RegExp(`^Organisms/${pascal(info.domain)}/`)
      : info.layer === 'screens' ? new RegExp(`^Screens/${pascal(info.domain)}/`)
      : rel.startsWith('shared/theme/') ? /^Foundations\//
      : /^(Atoms|Molecules|Templates)\//;
    const hint = info.layer === 'components' ? `Organisms/${pascal(info.domain)}/<Component>`
      : info.layer === 'screens' ? `Screens/${pascal(info.domain)}/<Screen>`
      : rel.startsWith('shared/theme/') ? 'Foundations/<Token>' : 'Atoms|Molecules|Templates/<Component>';
    if (!title) report('story-title', 'warning', shown(rel), 1, `set an explicit meta title: "${hint}"`);
    else if (!expected.test(title)) report('story-title', 'error', shown(rel), lineAt(code, code.indexOf(title)), `title "${title}" does not match its folder: use "${hint}"`);
  }

  // named exports only (Expo Router needs default exports in src/app; CSF needs one in stories)
  if (info.layer !== 'app' && !isDts && !isStory(rel)) {
    for (const match of code.matchAll(/\bexport\s+default\b|\bas\s+default\b/g)) {
      report('named-exports', 'error', shown(rel), lineAt(code, match.index), 'named exports only; default exports exist only in src/app routes');
    }
  }

  // network and env access stay in their wrappers
  if (!matchesAny(rel, config.fetchAllow)) {
    for (const match of code.matchAll(/(^|[^.\w$])fetch\s*\(/gm)) {
      report('no-direct-fetch', 'error', shown(rel), lineAt(code, match.index + match[1].length), 'fetch() is wrapped: call http from @/shared/lib/http/client in an api/ function');
    }
  }
  if (!matchesAny(rel, config.envAllow)) {
    for (const match of code.matchAll(/\bprocess\.env\b|\bexpoConfig\b/g)) {
      report('env-access', 'error', shown(rel), lineAt(code, match.index), 'environment values are read once in @/config/env; import env from there');
    }
  }

  // routes stay thin
  if (info.layer === 'app') {
    const forbidden = /\bStyleSheet\.create\b|\bclassName=|\buse(?:Query|Mutation|InfiniteQuery|QueryClient|SuspenseQuery)\b|\buseState\b|\buseEffect\b/;
    code.split('\n').forEach((line, i) => {
      if (forbidden.test(line)) report('route-thin', 'error', shown(rel), i + 1, 'routes hold no state, data or styles: move it to the screen in @/screens');
    });
    const lines = code.split('\n').filter((line) => line.trim()).length;
    if (lines > config.maxRouteLines) {
      report('route-thin', 'warning', shown(rel), 1, `${lines} lines; a route re-exports a screen or reads params and renders it (max ${config.maxRouteLines})`);
    }
  }

  // file size: components grow as a tree of small files
  if (base.endsWith('.tsx')) {
    const lines = code.split('\n').filter((line) => line.trim()).length;
    if (lines > config.maxTsxLines) {
      report('max-lines', 'error', shown(rel), 1, `${lines} lines (max ${config.maxTsxLines}): extract children as sibling files`);
    }
  }
}

if (!config.styling.engine) {
  report('style-engine', 'warning', 'package.json', 1, `styling engines ${config.styling.installed.join(' + ')} are both installed: set "styling": { "engine": "<the one shared/ui uses>" } in agent-foundry.config.json`);
}

// ---------- output ----------
const errors = findings.filter((f) => f.severity === 'error');
const warnings = findings.filter((f) => f.severity === 'warning');

if (flag('json')) {
  console.log(JSON.stringify({ files: files.length, styling: config.styling, errors: errors.length, warnings: warnings.length, findings }, null, 2));
} else {
  const order = { error: 0, warning: 1 };
  findings
    .sort((a, b) => order[a.severity] - order[b.severity] || a.rule.localeCompare(b.rule) || a.file.localeCompare(b.file) || a.line - b.line)
    .forEach((f) => console.log(`${f.severity === 'error' ? 'error' : 'warn '}  ${f.rule.padEnd(18)} ${f.file}:${f.line}  ${f.message}`));
  const summary = `check-arch: ${files.length} files in ${config.src}/ (styling: ${config.styling.engine ?? 'undecided'}), ${errors.length} error(s), ${warnings.length} warning(s)`;
  console.log(findings.length ? `\n${summary}` : `${summary} - architecture OK`);
}

process.exit(errors.length > 0 || (flag('strict') && warnings.length > 0) ? 1 : 0);

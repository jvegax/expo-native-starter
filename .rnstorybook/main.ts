import type { StorybookConfig } from '@storybook/react-native';

// Only the folders that hold views.
const main: StorybookConfig = {
  stories: [
    '../src/shared/**/*.stories.tsx',
    '../src/components/**/*.stories.tsx',
    '../src/screens/**/*.stories.tsx',
  ],
};

export default main;

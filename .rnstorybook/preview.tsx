import type { Preview } from '@storybook/react-native';

import { withI18n } from './decorators/with-i18n';
import { withQueryClient } from './decorators/with-query-client';
import { withTheme } from './decorators/with-theme';

const preview: Preview = {
  decorators: [withQueryClient, withI18n, withTheme], // the last one is the outermost
  parameters: { theme: 'light' }, // a story sets parameters: { theme: 'dark' }
};

export default preview;

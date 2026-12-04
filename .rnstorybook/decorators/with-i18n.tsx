import type { Decorator } from '@storybook/react-native';
import { I18nextProvider } from 'react-i18next';

import { i18n } from '@/config/i18n/i18n'; // initializes on import: same namespaces, same typed keys

export const withI18n: Decorator = (Story) => (
  <I18nextProvider i18n={i18n}>
    <Story />
  </I18nextProvider>
);

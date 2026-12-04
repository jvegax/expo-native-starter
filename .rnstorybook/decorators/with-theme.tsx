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

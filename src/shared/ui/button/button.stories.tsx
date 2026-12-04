import type { Meta, StoryObj } from '@storybook/react-native';
import { View } from 'react-native';

import { BUTTON_SIZES, BUTTON_VARIANTS, Button } from '@/shared/ui/button/button';

const meta = {
  title: 'Atoms/Button',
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

// The whole matrix at a glance: review it in light and dark.
export const AllVariants: Story = {
  render: (args) => (
    <View style={{ gap: 12, padding: 16 }}>
      {BUTTON_VARIANTS.flatMap((variant) =>
        BUTTON_SIZES.map((size) => (
          <Button key={`${variant}-${size}`} {...args} variant={variant} size={size} label={`${variant} ${size}`} />
        )),
      )}
    </View>
  ),
};
export const AllVariantsDark: Story = { ...AllVariants, parameters: { theme: 'dark' } };

import type { Meta, StoryObj } from '@storybook/react-native';

import { ClubCard } from '@/components/club/club/club-card/club-card';
import { buildClub } from '@/features/club/utils/club/club.fixtures';

const meta = {
  title: 'Organisms/Club/ClubCard',
  component: ClubCard,
  args: { club: buildClub() },
  argTypes: { onPress: { action: 'pressed' }, onPressIn: { action: 'pressedIn' } },
} satisfies Meta<typeof ClubCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithDescription: Story = { args: { club: buildClub({ description: 'Early sessions on weekdays.' }) } };
export const LongName: Story = {
  args: { club: buildClub({ name: 'The Very Long Name of a Historic Rowing and Sailing Club' }) },
};

import type { Meta, StoryObj } from '@storybook/react-native';
import type { QueryClient } from '@tanstack/react-query';

import { clubsQueryOptions } from '@/features/club/queries/club/get-clubs.query';
import { buildClubPage } from '@/features/club/utils/club/club.fixtures';
import { ClubListScreen } from '@/screens/club/club/club-list-screen';

const meta = {
  title: 'Screens/Club/ClubList',
  component: ClubListScreen,
} satisfies Meta<typeof ClubListScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

// Tapping a club calls router.push: with the router mock it shows up in the Actions panel.
export const Default: Story = {
  parameters: { seed: (client: QueryClient) => client.setQueryData(clubsQueryOptions().queryKey, buildClubPage(12)) },
};
export const Empty: Story = {
  parameters: { seed: (client: QueryClient) => client.setQueryData(clubsQueryOptions().queryKey, buildClubPage(0)) },
};

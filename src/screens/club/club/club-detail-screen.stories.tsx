import type { Meta, StoryObj } from '@storybook/react-native';
import type { QueryClient } from '@tanstack/react-query';

import { clubQueryOptions } from '@/features/club/queries/club/get-club.query';
import { membersQueryOptions } from '@/features/club/queries/member/get-members.query';
import { buildClub } from '@/features/club/utils/club/club.fixtures';
import { buildMembers } from '@/features/club/utils/member/member.fixtures';
import { ClubDetailScreen } from '@/screens/club/club/club-detail-screen';

const club = buildClub();

const meta = {
  title: 'Screens/Club/ClubDetail',
  component: ClubDetailScreen,
  args: { clubId: club.id },
} satisfies Meta<typeof ClubDetailScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: {
    seed: (client: QueryClient) => {
      client.setQueryData(clubQueryOptions(club.id).queryKey, club);
      client.setQueryData(membersQueryOptions(club.id).queryKey, buildMembers(club.id, 8));
    },
  },
};
export const NoMembers: Story = {
  parameters: {
    seed: (client: QueryClient) => {
      client.setQueryData(clubQueryOptions(club.id).queryKey, club);
      client.setQueryData(membersQueryOptions(club.id).queryKey, buildMembers(club.id, 0));
    },
  },
};
export const Dark: Story = { ...Default, parameters: { ...Default.parameters, theme: 'dark' } };

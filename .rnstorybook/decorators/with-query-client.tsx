import type { Decorator } from '@storybook/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

type Seed = (client: QueryClient) => void;

function StoryQueryClient({ seed, children }: { seed?: Seed; children: ReactNode }) {
  const [client] = useState(() => {
    const next = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    seed?.(next);
    return next;
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

export const withQueryClient: Decorator = (Story, { parameters }) => (
  <StoryQueryClient seed={parameters.seed as Seed | undefined}>
    <Story />
  </StoryQueryClient>
);

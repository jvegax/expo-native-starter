import type { Club } from '@/features/club/types/club/club.types';
import type { Paginated } from '@/shared/types/api.types';

/** Fake clubs for stories, tests and api/ mocks. Override only what the case is about. */
export function buildClub(overrides: Partial<Club> = {}): Club {
  return {
    id: 'club-1',
    name: 'Harbour Rowing Club',
    description: null,
    membersCount: 24,
    createdAt: '2026-01-15T10:00:00Z',
    ...overrides,
  };
}

export function buildClubPage(count: number): Paginated<Club> {
  const items = Array.from({ length: count }, (_, i) =>
    buildClub({ id: `club-${i + 1}`, name: `Club ${i + 1}`, membersCount: 5 + i * 3 }),
  );
  return { items, page: 1, pageSize: 20, total: count };
}

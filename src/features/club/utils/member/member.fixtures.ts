import { MEMBER_ROLES, type Member } from '@/features/club/types/member/member.types';
import type { Id } from '@/shared/types/common.types';

/** Fake members for stories, tests and api/ mocks. Override only what the case is about. */
export function buildMember(overrides: Partial<Member> = {}): Member {
  return {
    id: 'member-1',
    clubId: 'club-1',
    displayName: 'Alex Rivera',
    role: 'member',
    joinedAt: '2026-02-01T09:00:00Z',
    ...overrides,
  };
}

export function buildMembers(clubId: Id, count: number): Member[] {
  return Array.from({ length: count }, (_, i) =>
    buildMember({
      id: `member-${i + 1}`,
      clubId,
      displayName: `Member ${i + 1}`,
      role: MEMBER_ROLES[Math.min(i, MEMBER_ROLES.length - 1)],
    }),
  );
}

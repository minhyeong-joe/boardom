export const MIN_PLAYERS_FOR_KICK_VOTE: number;

export type RoomVoteRequest = { kind: 'kick'; targetUserId: string } | { kind: 'end-early' };
export type EndEarlyVoteOutcome = 'passed' | 'rejected' | 'expired' | 'cancelled';

export interface RoomVoteState {
  roomId: string;
  vote: {
    id: string;
    kind: RoomVoteRequest['kind'];
    targetName?: string;
    remainingMs: number;
    hasVoted: boolean;
  } | null;
}

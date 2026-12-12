import type { RoomMemberIdentity } from '../../../../shared/room-member'
import type { Language } from '../../i18n/translations'

export const presenceOrder = ['inGame', 'waiting', 'online', 'offline', 'unknown'] as const

export type PreviewFriend = RoomMemberIdentity & {
  status: typeof presenceOrder[number]
  gameId?: string
  roomJoin?: 'available' | 'full'
}

export type PreviewMessage = {
  id: string
  sentAt: number
  text: string | Record<Language, string>
  mine?: boolean
}

export type PreviewRequest = {
  id: string
  sender: PreviewFriend
  sentAt: number
  seen?: boolean
} & ({ kind: 'friend' } | { kind: 'room'; gameId: string })

function friend(displayName: string, avatarId: number, status: PreviewFriend['status'], gameId?: string, roomJoin?: PreviewFriend['roomJoin']): PreviewFriend {
  return { userId: `sample:${displayName.toLowerCase()}`, displayName, avatarId: `avatar_${avatarId}`, status, gameId, roomJoin }
}

const mina = friend('Mina', 2, 'inGame', 'splendor', 'available')
const alex = friend('Alex', 3, 'waiting', 'codenames', 'available')
const sora = friend('Sora', 5, 'online')
const nari = friend('Nari', 6, 'online')

export const sampleIncomingFriend = friend('Casey', 7, 'online')

export function createFriendsPreview() {
  const now = Date.now()
  const minutesAgo = (minutes: number) => now - minutes * 60_000
  const requests: PreviewRequest[] = [
    { id: 'sample-request', kind: 'friend', sender: nari, sentAt: minutesAgo(3) },
    { id: 'sample-room-alex', kind: 'room', sender: alex, gameId: 'codenames', sentAt: minutesAgo(25) },
    { id: 'sample-room-mina', kind: 'room', sender: mina, gameId: 'splendor', sentAt: minutesAgo(1100) },
  ]
  const conversations: Record<string, PreviewMessage[]> = {
    [mina.userId]: [
      { id: 'mina-1', sentAt: minutesAgo(1400), text: { en: 'Good game! Same time tomorrow?', ko: '재밌었어요! 내일도 같은 시간에 할까요?' } },
      { id: 'mina-2', sentAt: minutesAgo(1380), text: { en: 'Yes, let’s play another round.', ko: '좋아요. 한 판 더 해요.' }, mine: true },
      { id: 'mina-3', sentAt: minutesAgo(2), text: { en: 'I’m playing Splendor. Want to join our room?', ko: '스플렌더를 하고 있어요. 우리 방에 올래요?' } },
    ],
    [alex.userId]: [
      { id: 'alex-1', sentAt: minutesAgo(20), text: { en: 'We’re setting up Codenames.', ko: '코드네임을 준비 중이에요.' } },
      { id: 'alex-2', sentAt: minutesAgo(15), text: { en: 'There’s a seat open in our Codenames room.', ko: '코드네임 방에 자리가 있어요.' } },
    ],
    [sora.userId]: [
      { id: 'sora-1', sentAt: minutesAgo(30), text: { en: 'Are you still in the Vale lobby?', ko: '아직 베일 대기실에 있나요?' } },
    ],
  }
  return {
    friends: [mina, alex, friend('Theo', 4, 'waiting', 'vale-of-eternity', 'full'), sora, friend('Jamie', 7, 'offline')],
    conversations,
    unread: { [alex.userId]: 2, [sora.userId]: 1 } as Record<string, number>,
    requests,
  }
}

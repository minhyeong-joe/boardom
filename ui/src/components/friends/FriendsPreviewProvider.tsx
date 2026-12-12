import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { RoomMemberIdentity } from '../../../../shared/room-member'
import { getFriends, respondToFriendRequest, sendFriendRequest } from '../../api/friendsApi'
import sentSound from '../../assets/audio/message-sent.wav'
import receiveSound from '../../assets/audio/message-receive.wav'
import requestSound from '../../assets/audio/friend-request.wav'
import { FriendsPreviewContext } from './friendsPreviewContext'
import {
  createFriendsPreview,
  sampleIncomingFriend,
  type PreviewFriend,
  type PreviewMessage,
  type PreviewRequest,
} from './friendsPreviewData'

function playSound(source: string) {
  const audio = new Audio(source)
  void audio.play().catch(() => {})
}

function normalizeName(name: string) {
  return name.trim().toLowerCase()
}

function usePreviewState(accountId: string | undefined, displayName: string | null | undefined) {
  const [preview, setPreview] = useState(createFriendsPreview)
  const [live, setLive] = useState<Awaited<ReturnType<typeof getFriends>>>({ friends: [], incoming: [], outgoing: [] })
  const [seenRequestIds, setSeenRequestIds] = useState<string[]>([])
  const loading = useRef<AbortController>(null)
  const [invitations, setInvitations] = useState<string[]>([])
  const [joins, setJoins] = useState<string[]>([])
  const [hidden, setHidden] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [historyOrigin, setHistoryOrigin] = useState<{ locationKey: string; friendId: string }>()
  const [sort, setSort] = useState<'status' | 'name' | 'message'>('status')
  const friends: PreviewFriend[] = [...live.friends.map((friend) => ({ ...friend, status: 'unknown' as const })), ...preview.friends]
  const requests: PreviewRequest[] = [
    ...live.incoming.map(({ id, sender, sentAt }): PreviewRequest => ({
      id, sender: { ...sender, status: 'unknown' }, sentAt, kind: 'friend', seen: seenRequestIds.includes(id),
    })),
    ...preview.requests,
  ].sort((a, b) => b.sentAt - a.sentAt)
  const requestCount = requests.filter((request) => !request.seen).length
  const unreadCount = Object.values(preview.unread).reduce((sum, count) => sum + count, requestCount)

  const refreshFriends = useCallback(() => {
    if (!accountId) return
    loading.current?.abort()
    const controller = new AbortController()
    loading.current = controller
    return getFriends(controller.signal).then((result) => {
      if (!controller.signal.aborted) setLive(result)
    }).catch(() => {
      // Keep the last successful list while the connection is unavailable.
    })
  }, [accountId])

  useEffect(() => {
    void refreshFriends()
    window.addEventListener('focus', refreshFriends)
    return () => {
      window.removeEventListener('focus', refreshFriends)
      loading.current?.abort()
    }
  }, [refreshFriends])

  function markConversationRead(friendId: string) {
    setPreview((current) => current.unread[friendId] ? {
      ...current, unread: { ...current.unread, [friendId]: 0 },
    } : current)
  }

  function markRequestsSeen() {
    setSeenRequestIds((current) => [...new Set([...current, ...live.incoming.map(({ id }) => id)])])
    setPreview((current) => ({
      ...current, requests: current.requests.map((request) => ({ ...request, seen: true })),
    }))
  }

  async function finishRequest(request: PreviewRequest, accepted: boolean) {
    if (!preview.requests.some(({ id }) => id === request.id)) {
      await respondToFriendRequest(request.id, accepted)
      setLive((current) => ({
        ...current,
        incoming: current.incoming.filter(({ id }) => id !== request.id),
        friends: accepted && !current.friends.some(({ userId }) => userId === request.sender.userId)
          ? [...current.friends, request.sender] : current.friends,
      }))
      await refreshFriends()
      return
    }
    setPreview((current) => {
      if (!current.requests.some(({ id }) => id === request.id)) return current
      const friends = accepted && request.kind === 'friend' && !current.friends.some(({ userId }) => userId === request.sender.userId)
        ? [...current.friends, request.sender] : current.friends
      return { ...current, friends, requests: current.requests.filter(({ id }) => id !== request.id) }
    })
  }

  function hasOutgoingRequest(member: RoomMemberIdentity) {
    return live.outgoing.includes(member.userId)
  }

  async function requestFriend(member: RoomMemberIdentity) {
    const { status } = await sendFriendRequest({ userId: member.userId })
    if (status === 'sent') setLive((current) => ({ ...current, outgoing: [...new Set([...current.outgoing, member.userId])] }))
    await refreshFriends()
    return status
  }

  async function requestByName(name: string) {
    const lookup = normalizeName(name)
    if (lookup === normalizeName(displayName ?? '')) return 'self'
    try {
      const { status } = await sendFriendRequest({ displayName: name })
      await refreshFriends()
      return status
    } catch (error) {
      if (error instanceof Error && error.message === 'friendNameAmbiguous') return 'ambiguous'
      if (error instanceof Error && error.message === 'playerNotFound') return 'missing'
      return 'failed'
    }
  }

  function appendMessage(friendId: string, message: PreviewMessage) {
    setPreview((current) => ({
      ...current,
      conversations: { ...current.conversations, [friendId]: [...(current.conversations[friendId] ?? []), message] },
      unread: message.mine ? current.unread : { ...current.unread, [friendId]: (current.unread[friendId] ?? 0) + 1 },
    }))
  }

  function sendMessage(friendId: string, text: string) {
    appendMessage(friendId, { id: crypto.randomUUID(), text, sentAt: Date.now(), mine: true })
    playSound(sentSound)
  }

  function previewIncomingMessage(text: string) {
    const friend = preview.friends.find(({ userId }) => userId === 'sample:alex')
    if (!friend) return
    appendMessage(friend.userId, { id: crypto.randomUUID(), text, sentAt: Date.now() })
    playSound(receiveSound)
  }

  const canPreviewRequest = !preview.requests.some(({ sender }) => sender.userId === sampleIncomingFriend.userId)
    && !preview.friends.some(({ userId }) => userId === sampleIncomingFriend.userId)
  function previewIncomingRequest() {
    if (!canPreviewRequest) return
    const request: PreviewRequest = {
      id: crypto.randomUUID(), kind: 'friend', sender: sampleIncomingFriend, sentAt: Date.now(),
    }
    setPreview((current) => ({ ...current, requests: [request, ...current.requests] }))
    playSound(requestSound)
  }

  function invite(friendId: string, roomPath: string) {
    const key = `${roomPath}:${friendId}`
    setInvitations((current) => current.includes(key) ? current : [...current, key])
  }

  function requestJoin(friend: PreviewFriend) {
    if (friend.roomJoin === 'available') {
      setJoins((current) => current.includes(friend.userId) ? current : [...current, friend.userId])
    }
  }

  return {
    ...preview, friends, requests, accountId, requestCount, unreadCount, sort, setSort, hidden, setHidden, pinned, setPinned,
    hasOutgoingRequest, requestFriend, refreshFriends, historyOrigin, setHistoryOrigin,
    requestByName, finishRequest, markRequestsSeen, markConversationRead, sendMessage, canPreviewRequest,
    previewIncomingMessage, previewIncomingRequest, invitations, invite, joins, requestJoin,
  }
}

export type FriendsPreview = ReturnType<typeof usePreviewState>

export function FriendsPreviewProvider({ accountId, displayName, children }: {
  accountId?: string
  displayName?: string | null
  children: ReactNode
}) {
  const preview = usePreviewState(accountId, displayName)
  return <FriendsPreviewContext value={accountId ? preview : null}>{children}</FriendsPreviewContext>
}


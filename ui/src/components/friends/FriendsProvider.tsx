import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { AVATARS_UNLOCKED_EVENT, AVATAR_SEEN_EVENT } from '../../../../shared/avatars.mjs'
import type { AchievementAvatarId, AvatarUnlockNotice } from '../../../../shared/avatars.mjs'
import type { RoomMemberIdentity } from '../../../../shared/room-member'
import type { FriendRoomAdmission, FriendRoomNotice, FriendsSnapshot, FriendsUpdate } from '../../../../shared/friends'
import {
  friendLimitError, getFriends, markFriendRequestsSeen, removeFriend, respondToFriendRequest, respondToRoomRequest, sendFriendRequest,
  sendRoomRequest, updateFriendVisibility,
} from '../../api/friendsApi'
import receiveSound from '../../assets/audio/message-receive.wav'
import requestSound from '../../assets/audio/friend-request.wav'
import achievementSound from '../../assets/audio/achievement-unlocked.wav'
import { avatarText } from '../../i18n/avatarText'
import { LanguageContext } from '../../i18n/languageContext'
import { translations } from '../../i18n/translations'
import { useGameConnection } from '../../realtime/useGameConnection'
import { ACHIEVEMENT_RESULT_TOASTER_ID, AchievementResultContext } from '../../realtime/achievementResult'
import { FriendsContext } from './friendsContext'

const emptyFriends: FriendsSnapshot = {
  friends: [], incoming: [], outgoing: [], roomRequests: [], pendingRoomRequests: [], appearOffline: false,
}

type FriendRequest = (FriendsSnapshot['incoming'][number] & { kind: 'friend' }) | FriendRoomNotice
type FriendsView = { kind: 'friends' | 'requests' } | { kind: 'conversation'; friendId: string }

function playSound(source: string) {
  const audio = new Audio(source)
  void audio.play().catch(() => {})
}

function normalizeName(name: string) {
  return name.trim().toLowerCase()
}

function useFriendsState(
  accountId: string | undefined,
  displayName: string | null | undefined,
  onAvatarUnlocks: (accountId: string, ids: AchievementAvatarId[]) => void,
  onAvatarSeen: (accountId: string, id: string) => void,
) {
  const [snapshot, setSnapshot] = useState<FriendsSnapshot>()
  const [loadFailed, setLoadFailed] = useState(false)
  const live = snapshot ?? emptyFriends
  const [messageUpdates, setMessageUpdates] = useState<Record<string, string>>({})
  const heard = useRef(new Set<string>())
  const announced = useRef(new Set<AchievementAvatarId>())
  const [avatarNotices, setAvatarNotices] = useState<AvatarUnlockNotice[]>([])
  const [pendingResults, setPendingResults] = useState<ReadonlySet<string>>(() => new Set())
  const setAchievementResultPending = useCallback((matchId: string, pending: boolean) => {
    setPendingResults((current) => {
      if (current.has(matchId) === pending) return current
      const next = new Set(current)
      if (pending) next.add(matchId)
      else next.delete(matchId)
      return next
    })
  }, [])
  const language = useContext(LanguageContext)
  const { socket } = useGameConnection('friends', accountId)
  const loading = useRef<AbortController>(null)
  const [pinned, setPinned] = useState(false)
  const [view, setView] = useState<FriendsView>({ kind: 'friends' })
  const [historyOrigin, setHistoryOrigin] = useState<{ locationKey: string; friendId: string }>()
  const [sort, setSort] = useState<'status' | 'name' | 'message'>('status')
  if (view.kind === 'conversation' && snapshot && !snapshot.friends.some(({ userId }) => userId === view.friendId)) {
    setView({ kind: 'friends' })
  }
  const requests: FriendRequest[] = [
    ...live.incoming.map((request) => ({ ...request, kind: 'friend' as const })),
    ...live.roomRequests,
  ].sort((a, b) => b.sentAt - a.sentAt)
  const requestCount = requests.filter((request) => !request.seen).length
  const unreadCount = live.friends.reduce((total, friend) => total + friend.unread, requestCount)

  const refreshFriends = useCallback(() => {
    if (!accountId) return
    loading.current?.abort()
    const controller = new AbortController()
    loading.current = controller
    return getFriends(controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        setSnapshot(result)
        setLoadFailed(false)
      }
    }).catch(() => {
      if (!controller.signal.aborted) setLoadFailed(true)
    })
  }, [accountId])

  useEffect(() => {
    if (!accountId) return
    void refreshFriends()
    window.addEventListener('focus', refreshFriends)
    socket.on('connect', refreshFriends)
    function onChanged(update: FriendsUpdate) {
      if (update.kind !== 'list' && !heard.current.has(update.id)) {
        if (heard.current.size >= 256) {
          const first = heard.current.values().next().value
          if (first) heard.current.delete(first)
        }
        heard.current.add(update.id)
        if (update.kind === 'message' && !update.own) playSound(receiveSound)
        if (update.kind === 'request') playSound(requestSound)
      }
      if (update.kind === 'message') setMessageUpdates((current) => ({ ...current, [update.friendId]: update.id }))
      void refreshFriends()
    }
    socket.on('friends:changed', onChanged)
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refreshFriends() }, 30_000)
    return () => {
      window.removeEventListener('focus', refreshFriends)
      socket.off('connect', refreshFriends)
      socket.off('friends:changed', onChanged)
      window.clearInterval(timer)
      loading.current?.abort()
    }
  }, [accountId, refreshFriends, socket])

  useEffect(() => {
    if (!accountId) return
    const account = accountId
    function onUnlocked({ ids, matchId }: AvatarUnlockNotice) {
      const fresh = ids.filter((id) => {
        if (announced.current.has(id)) return false
        announced.current.add(id)
        return true
      })
      if (fresh.length === 0) return
      onAvatarUnlocks(account, fresh)
      setAvatarNotices((current) => [...current, { ids: fresh, matchId }])
    }
    const onSeen = (id: string) => onAvatarSeen(account, id)
    socket.on(AVATARS_UNLOCKED_EVENT, onUnlocked)
    socket.on(AVATAR_SEEN_EVENT, onSeen)
    return () => {
      socket.off(AVATARS_UNLOCKED_EVENT, onUnlocked)
      socket.off(AVATAR_SEEN_EVENT, onSeen)
    }
  }, [accountId, onAvatarSeen, onAvatarUnlocks, socket])

  useEffect(() => {
    const ready = avatarNotices.filter(({ matchId }) => !matchId || !pendingResults.has(matchId))
    if (!accountId || ready.length === 0) return
    // Allow the native results dialog to leave the top layer before showing the toast.
    const frame = requestAnimationFrame(() => {
      setAvatarNotices((current) => current.filter((notice) => !ready.includes(notice)))
      const resultToaster = document.querySelector(`dialog:modal .${ACHIEVEMENT_RESULT_TOASTER_ID}`)
      for (const { ids, matchId } of ready) {
        for (const id of ids) {
          toast.success(translations[language].avatarUnlocked, {
            id: `${accountId}-${id}`,
            description: avatarText[language][id].earned,
            position: 'top-left',
            duration: 4500,
            toasterId: !matchId && resultToaster ? ACHIEVEMENT_RESULT_TOASTER_ID : undefined,
          })
        }
      }
      playSound(achievementSound)
    })
    return () => cancelAnimationFrame(frame)
  }, [accountId, avatarNotices, language, pendingResults])

  async function markRequestsSeen() {
    const pairs = live.incoming.filter(({ seen }) => !seen).map(({ id }) => id)
    const rooms = live.roomRequests.filter(({ seen }) => !seen).map(({ id }) => id)
    for (let i = 0; i < Math.max(pairs.length, rooms.length); i += 50) {
      await markFriendRequestsSeen(pairs.slice(i, i + 50), rooms.slice(i, i + 50))
    }
    if (pairs.length || rooms.length) await refreshFriends()
  }

  async function finishRequest(request: FriendRequest, accepted: boolean): Promise<FriendRoomAdmission | undefined> {
    if (request.kind === 'friend') {
      await respondToFriendRequest(request.id, accepted)
      await refreshFriends()
      return
    }
    if (accepted && request.admission) return request.admission
    const result = await respondToRoomRequest(request.id, accepted)
    await refreshFriends()
    return result.admission
  }

  function hasOutgoingRequest(member: RoomMemberIdentity) {
    return live.outgoing.includes(member.userId)
  }

  async function requestFriend(member: RoomMemberIdentity) {
    const { status } = await sendFriendRequest({ userId: member.userId })
    if (status === 'sent') setSnapshot((current) => current && {
      ...current, outgoing: [...new Set([...current.outgoing, member.userId])],
    })
    await refreshFriends()
    return status
  }

  async function requestByName(name: string) {
    const lookup = normalizeName(name)
    if (lookup === normalizeName(displayName ?? '')) return 'self'
    try {
      const { status } = await sendFriendRequest({ displayName: name })
      void refreshFriends()
      return status
    } catch (error) {
      if (error instanceof Error && error.message === 'friendNameAmbiguous') return 'ambiguous'
      if (error instanceof Error && error.message === 'playerNotFound') return 'missing'
      return friendLimitError(error) ?? 'failed'
    }
  }

  async function requestRoom(friendId: string, kind: 'invite' | 'join') {
    await sendRoomRequest(friendId, kind)
    await refreshFriends()
  }

  async function removeFriendship(friendId: string) {
    await removeFriend(friendId)
    loading.current?.abort()
    setSnapshot((current) => current && {
      ...current,
      friends: current.friends.filter(({ userId }) => userId !== friendId),
      pendingRoomRequests: current.pendingRoomRequests.filter((request) => request.friendId !== friendId),
      roomRequests: current.roomRequests.filter(({ sender }) => sender.userId !== friendId),
    })
    setHistoryOrigin((current) => current?.friendId === friendId ? undefined : current)
    void refreshFriends()
  }

  async function setHidden(appearOffline: boolean) {
    await updateFriendVisibility(appearOffline)
    setSnapshot((current) => current && { ...current, appearOffline })
    await refreshFriends()
  }

  return {
    setAchievementResultPending,
    friends: live.friends, requests, messageUpdates, accountId, requestCount, unreadCount, sort, setSort,
    loadState: snapshot ? 'ready' : loadFailed ? 'failed' : 'loading',
    hidden: live.appearOffline, setHidden, pinned, setPinned, pendingRoomRequests: live.pendingRoomRequests,
    hasOutgoingRequest, requestFriend, refreshFriends, view, setView, historyOrigin, setHistoryOrigin,
    requestByName, finishRequest, markRequestsSeen, requestRoom, removeFriendship,
  }
}

export type FriendsState = ReturnType<typeof useFriendsState>

export function FriendsProvider({ accountId, displayName, onAvatarUnlocks, onAvatarSeen, children }: {
  accountId?: string
  displayName?: string | null
  onAvatarUnlocks: (accountId: string, ids: AchievementAvatarId[]) => void
  onAvatarSeen: (accountId: string, id: string) => void
  children: ReactNode
}) {
  const friends = useFriendsState(accountId, displayName, onAvatarUnlocks, onAvatarSeen)
  return (
    <AchievementResultContext value={friends.setAchievementResultPending}>
      <FriendsContext value={accountId ? friends : null}>{children}</FriendsContext>
    </AchievementResultContext>
  )
}


import { useEffect, useRef, useState } from 'react'
import type { DirectMessage } from '../../../../shared/friends'
import { getDirectMessages, markDirectMessagesRead, sendDirectMessage } from '../../api/friendsApi'

function mergeMessages(current: DirectMessage[], incoming: DirectMessage[]) {
  const messages = new Map(current.map((message) => [message.id, message]))
  for (const message of incoming) messages.set(message.id, message)
  return [...messages.values()].sort((a, b) => a.sequence - b.sequence)
}

export function useDirectConversation(friendId: string, update: string, onRead: () => void) {
  const [messages, setMessages] = useState<DirectMessage[]>([])
  const [before, setBefore] = useState<number>()
  const [loadFailed, setLoadFailed] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [ready, setReady] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const loaded = useRef(false)
  const latestSequence = useRef(0)
  const olderRequest = useRef<AbortController>(null)
  const pendingSend = useRef<{ text: string; clientId: string }>(undefined)
  const readThrough = useRef(0)

  useEffect(() => {
    const controller = new AbortController()
    void getDirectMessages(friendId, controller.signal).then((page) => {
      if (controller.signal.aborted) return
      const first = page.messages[0]?.sequence
      const reset = !loaded.current || (first !== undefined && first > latestSequence.current + 1)
      if (reset) {
        olderRequest.current?.abort()
        setLoadingOlder(false)
        setBefore(page.nextBefore)
        loaded.current = true
      }
      latestSequence.current = page.messages.at(-1)?.sequence ?? 0
      setMessages((current) => mergeMessages(reset ? [] : current, page.messages))
      setLoadFailed(false)
      setReady(true)
    }).catch(() => {
      if (!controller.signal.aborted) setLoadFailed(true)
    })
    return () => controller.abort()
  }, [friendId, update, attempt])

  useEffect(() => () => olderRequest.current?.abort(), [])

  async function loadOlder() {
    if (!before || olderRequest.current) return
    const controller = new AbortController()
    olderRequest.current = controller
    setLoadingOlder(true)
    try {
      const page = await getDirectMessages(friendId, controller.signal, before)
      if (controller.signal.aborted) return
      setBefore(page.nextBefore)
      setMessages((current) => mergeMessages(current, page.messages))
      setLoadFailed(false)
    } catch {
      if (!controller.signal.aborted) setLoadFailed(true)
    } finally {
      olderRequest.current = null
      if (!controller.signal.aborted) setLoadingOlder(false)
    }
  }

  async function send(text: string) {
    if (pendingSend.current?.text !== text) pendingSend.current = { text, clientId: crypto.randomUUID() }
    const message = await sendDirectMessage(friendId, text, pendingSend.current.clientId)
    pendingSend.current = undefined
    setMessages((current) => mergeMessages(current, [message]))
  }

  function markRead() {
    const through = messages.at(-1)?.sequence ?? 0
    if (through <= readThrough.current || document.visibilityState !== 'visible') return
    const previous = readThrough.current
    readThrough.current = through
    void markDirectMessagesRead(friendId, through).then(onRead).catch(() => {
      if (readThrough.current === through) readThrough.current = previous
    })
  }

  return {
    messages, ready, loadFailed, loadingOlder, hasOlder: !!before, loadOlder,
    retry: () => setAttempt((current) => current + 1), send, markRead,
  }
}

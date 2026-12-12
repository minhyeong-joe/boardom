import { useCallback, useEffect, useRef, useState } from 'react'
import answerTone from '../assets/audio/answer-tone.wav'
import message from '../assets/audio/message.mp3'
import sent from '../assets/audio/message-sent.wav'
import userEntrance from '../assets/audio/user-entrance.wav'

const SOUND_KEY = 'vale-room-chat-sound'
const sources = { message, sent, join: userEntrance, ready: answerTone }

export function useRoomChatSound() {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(SOUND_KEY) !== 'off')
  const enabledRef = useRef(enabled)
  const sounds = useRef(new Map<keyof typeof sources, HTMLAudioElement>())
  const messageAudioContext = useRef<AudioContext | null>(null)

  useEffect(() => {
    const clips = sounds.current
    return () => {
      clips.forEach((audio) => audio.pause())
      clips.clear()
      void messageAudioContext.current?.close().catch(() => {})
      messageAudioContext.current = null
    }
  }, [])

  const play = useCallback((kind: keyof typeof sources) => {
    if (!enabledRef.current) return
    let audio = sounds.current.get(kind)
    if (!audio) {
      audio = new Audio(sources[kind])
      audio.volume = kind === 'message' ? 1 : 0.4
      if (kind === 'message' && typeof AudioContext !== 'undefined') {
        // Preserve the room chime's gain above the media element's volume limit.
        const context = new AudioContext()
        const gain = context.createGain()
        gain.gain.value = 1.2
        context.createMediaElementSource(audio).connect(gain).connect(context.destination)
        messageAudioContext.current = context
      }
      sounds.current.set(kind, audio)
    }
    const context = messageAudioContext.current
    if (kind === 'message' && context && context.state !== 'running') {
      void context.resume().catch(() => {})
    }
    audio.currentTime = 0
    void audio.play().catch(() => {})
  }, [])

  const toggle = () => {
    const next = !enabledRef.current
    enabledRef.current = next
    setEnabled(next)
    localStorage.setItem(SOUND_KEY, next ? 'on' : 'off')
    if (!next) sounds.current.forEach((audio) => audio.pause())
  }

  return { enabled, play, toggle }
}

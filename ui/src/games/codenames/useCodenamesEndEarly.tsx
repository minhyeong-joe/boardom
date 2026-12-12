import { useRoomEndEarly } from '../../components/useRoomEndEarly'
import { codenamesMatchText } from './i18n'
import { useCodenamesPlay } from './playContext'

export function useCodenamesEndEarly(roomId: string | undefined, eligible: boolean, ready: boolean, blocked: boolean) {
  const { socket, language } = useCodenamesPlay()
  const { endEarlyQuestion, endEarlyPassed } = codenamesMatchText[language]
  return useRoomEndEarly({ socket, language, roomId, eligible, ready, blocked, question: endEarlyQuestion, passedMessage: endEarlyPassed })
}

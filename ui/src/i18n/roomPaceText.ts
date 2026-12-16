export const ROOM_PACES = ['chill', 'slow', 'fast', 'timed'] as const
export type RoomPace = typeof ROOM_PACES[number]
export const DEFAULT_ROOM_PACE = 'chill'
export type RoomPaceOptions = readonly [typeof DEFAULT_ROOM_PACE, ...Exclude<RoomPace, typeof DEFAULT_ROOM_PACE>[]]

export const roomPaceText = {
  en: {
    label: 'Pace',
    chill: 'Chill',
    slow: 'Slow',
    fast: 'Fast',
    timed: 'Timed',
    remaining: 'Time remaining',
  },
  ko: {
    label: '진행 속도',
    chill: '느긋',
    slow: '천천히',
    fast: '빠르게',
    timed: '시간제한',
    remaining: '남은 시간',
  },
} as const

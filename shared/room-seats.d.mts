export const ROOM_SEAT_ORDERS: readonly ['in-order', 'random']
export const DEFAULT_ROOM_SEAT_ORDER: 'in-order'
export type RoomSeatOrder = typeof ROOM_SEAT_ORDERS[number]

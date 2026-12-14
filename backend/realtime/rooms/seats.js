import crypto from 'node:crypto'

export function nextStartingSeat(previousIndex, playerCount) {
  return ((previousIndex ?? -1) + 1) % playerCount
}

export function matchSeats(players, seatOrder) {
  const seats = [...players]
  if (seatOrder === 'random') {
    for (let index = seats.length - 1; index > 0; index--) {
      const other = crypto.randomInt(index + 1)
      const player = seats[index]
      seats[index] = seats[other]
      seats[other] = player
    }
  }
  return seats
}

import ambassador from '../../assets/coup/ambassador.jfif'
import ambassadorEmblem from '../../assets/coup/ambassador_emblem.png'
import assassin from '../../assets/coup/assassin.jfif'
import assassinEmblem from '../../assets/coup/assassin_emblem.png'
import captain from '../../assets/coup/captain.jfif'
import captainEmblem from '../../assets/coup/captain_emblem.png'
import contessa from '../../assets/coup/contessa.jfif'
import contessaEmblem from '../../assets/coup/contessa_emblem.png'
import duke from '../../assets/coup/duke.jfif'
import dukeEmblem from '../../assets/coup/duke_emblem.png'
import cardBack from '../../assets/coup/back_of_card.png'
import coin from '../../assets/coup/coin.png'
import type { CoupRole } from './pieces'

export const coupRoleImages = { ambassador, assassin, captain, contessa, duke } satisfies Record<CoupRole, string>
export const coupRoleEmblems = {
  ambassador: ambassadorEmblem,
  assassin: assassinEmblem,
  captain: captainEmblem,
  contessa: contessaEmblem,
  duke: dukeEmblem,
} satisfies Record<CoupRole, string>
export { cardBack, coin }

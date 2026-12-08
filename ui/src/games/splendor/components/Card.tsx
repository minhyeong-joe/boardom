import type { SplendorDevelopment, SplendorGem } from '../../../../../shared/splendor-match'
import back1 from '../../../assets/splendor/development_cards/preview/back-L1.png'
import back2 from '../../../assets/splendor/development_cards/preview/back-L2.png'
import back3 from '../../../assets/splendor/development_cards/preview/back-L3.png'

const cardBacks = { 1: back1, 2: back2, 3: back3 }
const cardImages = import.meta.glob<string>('../../../assets/splendor/development_cards/*-L?-??.png', {
  eager: true,
  import: 'default',
})

const cardColors = {
  diamond: 'white',
  sapphire: 'blue',
  emerald: 'green',
  ruby: 'red',
  onyx: 'black',
} satisfies Record<SplendorGem, string>

type CardProps = {
  tier: SplendorDevelopment['tier']
  alt: string
  className?: string
  motionKey?: string
} & ({ bonus: SplendorGem; number: number } | { bonus?: never; number?: never })

export function Card({ tier, bonus, number, alt, className, motionKey }: CardProps) {
  const src = bonus === undefined
    ? cardBacks[tier]
    : cardImages[`../../../assets/splendor/development_cards/${cardColors[bonus]}-L${tier}-${String(number).padStart(2, '0')}.png`]

  return <img src={src} alt={alt} className={`rounded-[8%/6%] ${className ?? ''}`} data-splendor-motion={motionKey} />
}

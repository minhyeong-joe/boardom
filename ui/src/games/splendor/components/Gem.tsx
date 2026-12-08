import type { SplendorGem } from '../../../../../shared/splendor-match'
import diamond from '../../../assets/splendor/gems/preview/gem_diamond.png'
import emerald from '../../../assets/splendor/gems/preview/gem_emerald.png'
import gold from '../../../assets/splendor/gems/preview/gem_gold.png'
import onyx from '../../../assets/splendor/gems/preview/gem_onyx.png'
import ruby from '../../../assets/splendor/gems/preview/gem_ruby.png'
import sapphire from '../../../assets/splendor/gems/preview/gem_sapphire.png'

const gemImages = { diamond, emerald, gold, onyx, ruby, sapphire }

export function Gem({ gem, alt, className, motionKey }: {
  gem: SplendorGem | 'gold'
  alt: string
  className?: string
  motionKey?: string
}) {
  return <img src={gemImages[gem]} alt={alt} className={className} data-splendor-motion={motionKey} />
}

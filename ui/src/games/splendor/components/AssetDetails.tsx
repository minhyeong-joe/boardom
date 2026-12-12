import type { ComponentProps } from 'react'
import { GameAssetDetails } from '../../../components/GameAssetDetails'

export function AssetDetails({ motionKey, ...props }: Omit<ComponentProps<typeof GameAssetDetails>, 'wrapperAttributes'> & {
  motionKey?: string
}) {
  const motionAttributes = { 'data-splendor-motion': motionKey }
  return <GameAssetDetails {...props} wrapperAttributes={motionAttributes} />
}

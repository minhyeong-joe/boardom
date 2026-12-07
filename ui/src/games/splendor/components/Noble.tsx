import collection from '../../../assets/splendor/nobles/collection.webp'

const tilePositions = {
  catherine: [30, 53],
  elisabeth: [202, 53],
  isabella: [375, 53],
  machiavelli: [547, 53],
  suleiman: [720, 53],
  anne: [30, 279],
  charles: [202, 279],
  francis: [375, 279],
  henry: [547, 279],
  mary: [720, 279],
} as const

// The 900 × 478 sheet includes captions and space between its 150 × 153 tiles.
const sheet = { width: 900, height: 478 }
const tile = { width: 150, height: 153 }

export function Noble({ noble, label, className = 'w-28' }: {
  noble: keyof typeof tilePositions
  label: string
  className?: string
}) {
  const [x, y] = tilePositions[noble]

  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{
        display: 'inline-block',
        aspectRatio: `${tile.width} / ${tile.height}`,
        backgroundImage: `url(${collection})`,
        backgroundSize: `${sheet.width / tile.width * 100}% ${sheet.height / tile.height * 100}%`,
        backgroundPosition: `${x / (sheet.width - tile.width) * 100}% ${y / (sheet.height - tile.height) * 100}%`,
        backgroundRepeat: 'no-repeat',
      }}
    />
  )
}

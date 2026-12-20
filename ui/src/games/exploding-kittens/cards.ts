export const cats = ['beard', 'cattermelon', 'potato', 'rainbow', 'taco'] as const
export const cardKinds = [
  'kitten', 'defuse', 'attack', 'targeted', 'skip', 'see', 'alter',
  'shuffle', 'bottom', 'favor', 'nope', ...cats, 'feral',
] as const

export type CardKind = typeof cardKinds[number]
export type Card = { id: string; kind: CardKind; image: string }

const prefixes: Record<CardKind, string> = {
  beard: 'Beard-Cat', cattermelon: 'Cattermelon', potato: 'Hairy-Potato-Cat',
  rainbow: 'Rainbow-Ralphing-Cat', taco: 'Tacocat', feral: 'Feral-Cat',
  kitten: 'Exploding-Kitten', defuse: 'Defuse', attack: 'Attack', targeted: 'Targeted-Attack',
  skip: 'Skip', see: 'See-the-Future', alter: 'Alter-the-Future', shuffle: 'Shuffle',
  bottom: 'Draw-from-the-Bottom', favor: 'Favo', nope: 'Nope',
}
const images = import.meta.glob<string>('../../assets/exploding-kittens/cards/*.jpg', {
  eager: true, import: 'default', query: '?url',
})
export const cardArtwork = Object.fromEntries(cardKinds.map(kind => [
  kind, Object.keys(images).filter(path => path.split('/').at(-1)?.startsWith(prefixes[kind]))
    .sort().map(path => images[path]),
])) as Record<CardKind, string[]>

export const representativeCards = cardKinds.map(kind => ({ id: kind, kind, image: cardArtwork[kind][0] }))

const images = import.meta.glob<string>([
  '../../assets/secret-hitler/{board-*,bullet-hole,party-membership*,player-icon-*,policy-*,role-*,victory-*,vote-*}.png',
  '!../../assets/secret-hitler/policy-folder-cover-back.png',
], { eager: true, import: 'default' })

export function pieceImage(file: string) {
  return images[`../../assets/secret-hitler/${file}.png`]
}

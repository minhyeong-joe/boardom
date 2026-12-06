import avatar1 from '../assets/avatar_1.png'
import avatar2 from '../assets/avatar_2.png'
import avatar3 from '../assets/avatar_3.png'
import avatar4 from '../assets/avatar_4.png'
import avatar5 from '../assets/avatar_5.png'
import avatar6 from '../assets/avatar_6.png'
import avatar7 from '../assets/avatar_7.png'

export const avatars = [
  { id: 'avatar_1', image: avatar1 },
  { id: 'avatar_2', image: avatar2 },
  { id: 'avatar_3', image: avatar3 },
  { id: 'avatar_4', image: avatar4 },
  { id: 'avatar_5', image: avatar5 },
  { id: 'avatar_6', image: avatar6 },
  { id: 'avatar_7', image: avatar7 },
] as const

export function getAvatar(id?: string) {
  return avatars.find((avatar) => avatar.id === id) ?? avatars[0]
}

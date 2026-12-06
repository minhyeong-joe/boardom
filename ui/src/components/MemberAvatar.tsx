import { getAvatar } from '../data/avatars'

export function MemberAvatar({ avatarId, size = 32 }: { avatarId?: string; size?: number }) {
  const avatar = getAvatar(avatarId)
  return (
    <img
      src={avatar.image}
      alt=""
      width={size}
      height={size}
      data-avatar-id={avatar.id}
      className="shrink-0 rounded-full object-cover"
    />
  )
}

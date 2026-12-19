export function GameBanner({ title, heading, banner, imagePosition = 'object-bottom', className = '' }: {
  title: string
  heading: string
  banner?: string
  imagePosition?: string
  className?: string
}) {
  return (
    <header className={`relative isolate overflow-hidden rounded-2xl bg-[#101f31] px-5 py-7 text-white sm:px-9 sm:py-10 ${className}`}>
      {banner && <img src={banner} alt="" className={`absolute inset-0 -z-20 size-full object-cover ${imagePosition}`} />}
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#101b2a] via-[#101b2a]/85 to-[#101b2a]/25" />
      <h1 className="m-0! text-left!">
        <span className="block text-sm font-semibold text-[#f5d793]">{title}</span>
        <span className="mt-1 block text-3xl sm:text-4xl">{heading}</span>
      </h1>
    </header>
  )
}

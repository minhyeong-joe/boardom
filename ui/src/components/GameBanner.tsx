const bannerStyles = {
  lobby: {
    padding: 'py-7 sm:py-10',
    gradient: 'via-[#101b2a]/85 to-[#101b2a]/25',
    heading: '',
    title: '',
  },
  rules: {
    padding: 'py-8 sm:py-12',
    gradient: 'via-[#101b2a]/90 to-[#101b2a]/30',
    heading: 'font-bold',
    title: 'tracking-wide',
  },
}

export function GameBanner({ variant, title, heading, banner, imagePosition = 'object-bottom' }: {
  variant: keyof typeof bannerStyles
  title: string
  heading: string
  banner?: string
  imagePosition?: string
}) {
  const styles = bannerStyles[variant]

  return (
    <header className={`relative isolate overflow-hidden rounded-2xl bg-[#101f31] px-5 text-white sm:px-9 ${styles.padding}`}>
      {banner && <img src={banner} alt="" className={`absolute inset-0 -z-20 size-full object-cover ${imagePosition}`} />}
      <div className={`absolute inset-0 -z-10 bg-linear-to-r from-[#101b2a] ${styles.gradient}`} />
      <h1 className={`m-0! text-left! ${styles.heading}`}>
        <span className={`block text-sm font-semibold text-[#f5d793] ${styles.title}`}>{title}</span>
        <span className="mt-1 block text-3xl sm:text-4xl">{heading}</span>
      </h1>
    </header>
  )
}

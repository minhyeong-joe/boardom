import { translations, type Language } from '../i18n/translations'

export function HowToPlayBanner({ language, title, banner, imagePosition = 'object-bottom' }: {
  language: Language
  title: string
  banner?: string
  imagePosition?: string
}) {
  return (
    <header className="relative isolate overflow-hidden rounded-2xl bg-[#101f31] px-5 py-8 text-white sm:px-9 sm:py-12">
      {banner && <img src={banner} alt="" className={`absolute -z-20 inset-0 size-full object-cover ${imagePosition}`} />}
      <div className="absolute -z-10 inset-0 bg-linear-to-r from-[#101b2a] via-[#101b2a]/90 to-[#101b2a]/30" />
      <h1 className="m-0! text-left! font-bold">
        <span className="block text-sm font-semibold tracking-wide text-[#f5d793]">{title}</span>
        <span className="mt-1 block text-3xl sm:text-4xl">{translations[language].howToPlay}</span>
      </h1>
    </header>
  )
}

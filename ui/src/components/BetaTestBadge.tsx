import { translations, type Language } from '../i18n/translations'

export function BetaTestBadge({ language }: { language: Language }) {
  return (
    <span className="rounded-full border border-warning-line bg-warning-surface px-2 py-0.5 text-xs leading-tight font-semibold whitespace-nowrap text-warning">
      {translations[language].betaTest}
    </span>
  )
}

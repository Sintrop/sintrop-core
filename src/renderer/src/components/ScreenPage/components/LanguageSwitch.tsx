import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { useSettingsContext } from '@renderer/hooks/useSettingsContext'

const LANGUAGES = ['pt', 'en']

export function LanguageSwitch(): JSX.Element {
  const { i18n } = useTranslation()
  const { handleChangeLanguage } = useSettingsContext()

  return (
    <div className="flex h-10 p-1 rounded-xl bg-card-1 border border-border">
      {LANGUAGES.map((lang) => (
        <button
          key={lang}
          onClick={() => lang !== i18n.language && handleChangeLanguage(lang)}
          className={`px-3 rounded-lg text-xs font-bold hover:cursor-pointer ${
            i18n.language === lang ? 'bg-card-3 text-white' : 'text-muted hover:text-white'
          }`}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

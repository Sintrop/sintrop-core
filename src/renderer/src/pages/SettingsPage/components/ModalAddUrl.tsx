import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MdClose } from 'react-icons/md'
import { normalizeUrl } from '@renderer/contexts/SettingsContext'

interface Props {
  /** URLs already in the list */
  existing: string[]
  close: () => void
  add: (url: string) => void
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

export function ModalAddUrl({ existing, close, add }: Props): JSX.Element {
  const { t } = useTranslation()
  const [url, setUrl] = useState<string>('')
  const [error, setError] = useState<string>()

  function handleAdd(): void {
    const value = normalizeUrl(url)
    if (!isHttpUrl(value)) return setError(t('settingsPage.invalidUrl'))
    if (existing.includes(value)) return setError(t('settingsPage.duplicateUrl'))
    add(value)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <form
        className="relative flex flex-col gap-3 w-[420px] p-6 rounded-2xl bg-card-1 border border-border shadow-2xl"
        onSubmit={(e) => {
          e.preventDefault()
          handleAdd()
        }}
      >
        <p className="text-white font-bold">{t('addUrl')}</p>
        <button
          type="button"
          className="absolute top-4 right-4 text-muted hover:text-white hover:cursor-pointer"
          onClick={close}
        >
          <MdClose size={22} />
        </button>

        <input
          autoFocus
          value={url}
          onChange={(e) => {
            setUrl(e.target.value)
            setError(undefined)
          }}
          placeholder="https://..."
          spellCheck={false}
          className="w-full h-10 px-3 rounded-xl bg-card-2 border border-border text-white font-mono text-sm outline-none focus:border-accent/50"
        />
        {error && <p className="text-sm text-red-300">{error}</p>}

        <button
          type="submit"
          className="w-full h-10 rounded-xl bg-green-primary hover:bg-green-hover font-semibold text-white hover:cursor-pointer disabled:opacity-50 disabled:cursor-default"
          disabled={!url.trim()}
        >
          {t('settingsPage.add')}
        </button>
      </form>
    </div>
  )
}

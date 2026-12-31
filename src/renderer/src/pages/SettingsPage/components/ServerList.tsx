import { JSX, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MdDeleteOutline, MdRefresh } from 'react-icons/md'
import { ServerStatus } from '../checks'
import { ModalAddUrl } from './ModalAddUrl'

interface Props {
  title: string
  description: string
  urls: string[]
  /** official servers, in order: the first is the default, the others are backups */
  official: string[]
  selected: string
  /** server answering right now, when the app moved to a backup */
  active?: string
  check: (url: string) => Promise<ServerStatus>
  onSelect: (url: string) => void
  onAdd: (url: string) => void
  onRemove: (url: string) => void
}

export function ServerList({
  title,
  description,
  urls,
  official,
  selected,
  active = selected,
  check,
  onSelect,
  onAdd,
  onRemove
}: Props): JSX.Element {
  const { t } = useTranslation()
  const [statuses, setStatuses] = useState<Record<string, ServerStatus>>({})
  const [adding, setAdding] = useState(false)

  const checkAll = useCallback(
    (list: string[]) => {
      setStatuses((current) => ({
        ...current,
        ...Object.fromEntries(list.map((url) => [url, { state: 'checking' } as ServerStatus]))
      }))
      for (const url of list) {
        check(url).then((status) => setStatuses((current) => ({ ...current, [url]: status })))
      }
    },
    [check]
  )

  const key = urls.join('|')
  useEffect(() => {
    checkAll(key.split('|'))
  }, [key, checkAll])

  function label(url: string): string {
    const index = official.indexOf(url)
    if (index === 0) return t('settingsPage.default')
    if (index > 0) return t('settingsPage.backup')
    return t('settingsPage.custom')
  }

  return (
    <section className="flex flex-col gap-4 p-6 rounded-2xl bg-card-1 border border-border">
      <div className="flex flex-col gap-1">
        <p className="text-white font-bold">{title}</p>
        <p className="text-sm text-gray-300">{description}</p>
      </div>

      {active !== selected && (
        <p className="text-sm text-amber-200">
          {t('settingsPage.fallbackNotice', { selected, active })}
        </p>
      )}

      <div className="flex flex-col divide-y divide-border rounded-xl border border-border">
        {urls.map((url) => (
          <div key={url} className="flex items-center gap-3 px-3 py-3">
            <input
              type="radio"
              name={title}
              checked={url === selected}
              onChange={() => onSelect(url)}
              className="accent-green-600 w-4 h-4 shrink-0 hover:cursor-pointer"
            />
            <button
              onClick={() => onSelect(url)}
              className="flex flex-col gap-1 flex-1 min-w-0 text-left hover:cursor-pointer"
            >
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm text-white break-all">{url}</span>
                <span className="px-2 py-0.5 rounded-md bg-card-3 text-xs text-gray-200">
                  {label(url)}
                </span>
                {url === active && (
                  <span className="px-2 py-0.5 rounded-md bg-accent/15 text-xs text-accent font-semibold">
                    {t('settingsPage.inUse')}
                  </span>
                )}
              </span>
              <Status status={statuses[url]} />
            </button>
            {!official.includes(url) && (
              <button
                onClick={() => onRemove(url)}
                title={t('settingsPage.remove')}
                className="text-muted hover:text-red-300 hover:cursor-pointer shrink-0"
              >
                <MdDeleteOutline size={20} />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-end gap-2">
        <button
          onClick={() => checkAll(urls)}
          className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-card-2 border border-border text-sm font-semibold text-white hover:cursor-pointer"
        >
          <MdRefresh size={16} />
          {t('settingsPage.checkAgain')}
        </button>
        <button
          onClick={() => setAdding(true)}
          className="h-9 px-4 rounded-xl bg-card-2 border border-border text-sm font-semibold text-white hover:cursor-pointer"
        >
          {t('addUrl')}
        </button>
      </div>

      {adding && (
        <ModalAddUrl
          existing={urls}
          close={() => setAdding(false)}
          add={(url) => {
            setAdding(false)
            onAdd(url)
          }}
        />
      )}
    </section>
  )
}

function Status({ status }: { status?: ServerStatus }): JSX.Element {
  const { t, i18n } = useTranslation()
  if (!status || status.state === 'checking') {
    return <span className="text-xs text-muted">{t('settingsPage.checking')}</span>
  }
  const number = (value: number): string => new Intl.NumberFormat(i18n.language).format(value)
  const [dot, text] =
    status.state === 'ok'
      ? [
          'bg-accent',
          status.block !== undefined
            ? t('settingsPage.statusBlock', { block: number(status.block), ms: status.ms })
            : status.version
              ? t('settingsPage.statusVersion', { version: status.version, ms: status.ms })
              : t('settingsPage.statusOk', { ms: status.ms })
        ]
      : status.state === 'wrongChain'
        ? ['bg-amber-400', t('settingsPage.statusWrongChain', { chainId: status.chainId })]
        : ['bg-red-400', t('settingsPage.statusDown', { reason: status.reason })]
  return (
    <span className="flex items-center gap-2 text-xs text-gray-300">
      <span className={`w-2 h-2 rounded-full ${dot}`} />
      {text}
    </span>
  )
}

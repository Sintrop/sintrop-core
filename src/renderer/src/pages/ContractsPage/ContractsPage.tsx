import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { isAddress } from 'viem'
import { MdPublish } from 'react-icons/md'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { Card, CopyButton, Empty } from '@renderer/explorer/components/ui'
import { publishedContracts } from '@renderer/lib/contractSource'

const input =
  'flex-1 h-10 px-3 rounded-xl bg-card-2 border border-border text-white font-mono text-sm outline-none placeholder:text-muted focus:border-accent/50'
const primary =
  'flex items-center gap-2 h-10 px-4 rounded-xl bg-green-primary hover:bg-green-hover text-white text-sm font-semibold hover:cursor-pointer disabled:opacity-40 disabled:cursor-default'

export function ContractsPage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const [address, setAddress] = useState('')
  const published = publishedContracts()
  const valid = isAddress(address.trim())

  return (
    <ScreenPage pageTitle={t('contracts.title')} subtitle={t('contracts.subtitle')}>
      <Card title={t('contracts.openTitle')}>
        <form
          className="flex flex-col gap-3 py-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (valid) navigate(`/contract/${address.trim()}`)
          }}
        >
          <p className="text-sm text-gray-300">{t('contracts.openHint')}</p>
          <div className="flex gap-2">
            <input
              className={input}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="0x..."
              spellCheck={false}
            />
            <button type="submit" className={primary} disabled={!valid}>
              {t('contracts.open')}
            </button>
          </div>
        </form>
      </Card>

      <Card title={t('contracts.publishTitle')}>
        <div className="flex items-center justify-between gap-4 py-3">
          <p className="text-sm text-gray-300">{t('contracts.publishHint')}</p>
          <button className={`${primary} shrink-0`} onClick={() => navigate('/deploy')}>
            <MdPublish size={18} />
            {t('contracts.publish')}
          </button>
        </div>
      </Card>

      <Card title={t('contracts.publishedTitle')} action={published.length || undefined}>
        {published.length === 0 ? (
          <Empty>{t('contracts.noneHere')}</Empty>
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {published.map((item) => (
              <div key={item.address} className="flex items-center justify-between gap-4 py-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-white font-bold">{item.name}</span>
                  <span className="flex items-center gap-2 font-mono text-xs text-muted break-all">
                    {item.address} <CopyButton value={item.address} />
                  </span>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-xs text-muted">
                    {new Date(item.publishedAt).toLocaleDateString(i18n.language)}
                  </span>
                  <button
                    onClick={() => navigate(`/contract/${item.address}`)}
                    className="text-sm text-accent font-semibold hover:underline hover:cursor-pointer"
                  >
                    {t('contracts.open')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="pb-3 text-xs text-muted">{t('contracts.localHint')}</p>
      </Card>
    </ScreenPage>
  )
}

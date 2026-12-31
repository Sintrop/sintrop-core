import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { formatGwei } from 'viem'
import { useGasPrice } from 'wagmi'
import { useLatestBlock } from '@renderer/explorer/hooks'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { AppCard } from '@renderer/components/AppCard/AppCard'
import { apps, verifiedContractsCount } from '@renderer/data/apps'
import { Balance } from './components/Balance/Balance'
import { SendTransaction } from './components/SendTransaction/SendTransaction'
import { LatestBlocks } from '@renderer/explorer/components/LatestBlocks'

export function HomePage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const blockNumber = useLatestBlock()
  const { data: gasPrice } = useGasPrice()

  return (
    <ScreenPage pageTitle={t('overview.title')} subtitle={t('overview.subtitle')}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label={t('network.currentBlock')}
          value={blockNumber ? Intl.NumberFormat('pt-BR').format(blockNumber) : '-'}
        />
        <StatCard
          label={t('network.gasPrice')}
          value={
            gasPrice
              ? `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(Number(formatGwei(gasPrice)))} GWEI`
              : '-'
          }
        />
        <StatCard label={t('overview.verifiedApps')} value={String(apps.length)} />
        <StatCard label={t('overview.verifiedContracts')} value={String(verifiedContractsCount)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Balance />
        <SendTransaction />
      </div>

      <LatestBlocks rows={6} showLink />

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-white font-bold text-xl">{t('overview.verifiedApps')}</h2>
          <button
            onClick={() => navigate('/apps')}
            className="text-accent text-sm font-semibold hover:cursor-pointer hover:underline"
          >
            {t('overview.seeAll')}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {apps.slice(0, 3).map((app) => (
            <AppCard key={app.slug} app={app} />
          ))}
        </div>
      </section>
    </ScreenPage>
  )
}

function StatCard({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="flex flex-col gap-1 p-5 rounded-2xl bg-card-1 border border-border">
      <p className="text-muted text-sm">{label}</p>
      <p className="text-white font-bold text-2xl">{value}</p>
    </div>
  )
}

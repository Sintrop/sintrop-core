import { JSX } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import {
  getAllTransfers,
  getTokenStats,
  holdersFromTransfers,
  RC_DECIMALS,
  RC_SYMBOL
} from '@renderer/explorer/lib/protocol'
import { Card, Loading, RpcErrorMessage, Stat } from '@renderer/explorer/components/ui'
import { AddressLink, Amount } from '@renderer/explorer/components/links'
import { TransferTable } from '@renderer/explorer/components/tables'

const rc = (value: bigint): JSX.Element => (
  <Amount value={value} decimals={RC_DECIMALS} symbol={RC_SYMBOL} maxFractionDigits={0} />
)

export function TokenPage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const stats = useQuery({ queryKey: ['explorer', 'tokenStats'], queryFn: getTokenStats })
  const transfers = useQuery({
    queryKey: ['explorer', 'allTransfers'],
    queryFn: getAllTransfers,
    staleTime: 5 * 60_000
  })

  const holders = transfers.data ? holdersFromTransfers(transfers.data) : undefined
  const supply = stats.data?.totalSupply
  const outsidePools = stats.data ? stats.data.totalSupply - stats.data.totalLocked : undefined

  return (
    <ScreenPage pageTitle={t('explorer.rcToken')} subtitle={t('explorer.rcTokenSubtitle')} showBack>
      <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-3">
        <Stat label={t('explorer.totalSupply')} value={stats.data && rc(stats.data.totalSupply)} />
        <Stat label={t('explorer.locked')} value={stats.data && rc(stats.data.totalLocked)} />
        <Stat
          label={t('explorer.outsidePools')}
          value={outsidePools !== undefined ? rc(outsidePools) : undefined}
        />
        <Stat label={t('explorer.certified')} value={stats.data && rc(stats.data.totalCertified)} />
        <Stat
          label={t('explorer.holders')}
          value={holders && new Intl.NumberFormat(i18n.language).format(holders.length)}
        />
      </div>
      {stats.isError && <RpcErrorMessage onRetry={() => stats.refetch()} />}

      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-6 items-start">
        <Card title={t('explorer.topHolders')}>
          {transfers.isLoading ? (
            <Loading rows={10} />
          ) : transfers.isError ? (
            <RpcErrorMessage onRetry={() => transfers.refetch()} />
          ) : (
            <ol className="flex flex-col divide-y divide-border">
              {holders!.slice(0, 20).map((holder, i) => {
                const share = supply
                  ? Number((holder.balance * 1_000_000n) / supply) / 1_000_000
                  : undefined
                return (
                  <li key={holder.address} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="w-6 shrink-0 text-right text-xs text-muted tabular-nums">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <AddressLink address={holder.address} short />
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-semibold text-white">{rc(holder.balance)}</span>
                      {share !== undefined && (
                        <span className="block text-xs text-muted">
                          {new Intl.NumberFormat(i18n.language, {
                            style: 'percent',
                            maximumFractionDigits: 2
                          }).format(share)}
                        </span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ol>
          )}
        </Card>

        <Card
          title={t('explorer.recentTransfers')}
          action={
            transfers.data
              ? t('explorer.totalTransfers', { count: transfers.data.length })
              : undefined
          }
        >
          {transfers.isLoading ? (
            <Loading rows={10} />
          ) : transfers.isError ? (
            <RpcErrorMessage onRetry={() => transfers.refetch()} />
          ) : (
            <TransferTable transfers={transfers.data!.slice(0, 20)} />
          )}
        </Card>
      </div>
    </ScreenPage>
  )
}

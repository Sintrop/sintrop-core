import { JSX } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MdViewInAr } from 'react-icons/md'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { useLatestBlock, useRecentBlocks } from '@renderer/explorer/hooks'
import { getBlockTimestamps, getGasPrice, getTxPoolStatus } from '@renderer/explorer/lib/chain'
import {
  formatHashrate,
  formatUnitsLocale,
  hexToBigInt,
  hexToNumber
} from '@renderer/explorer/lib/format'
import { getProtocolActivity } from '@renderer/explorer/lib/protocol'
import { Card, Empty, Loading, RpcErrorMessage, Stat } from '@renderer/explorer/components/ui'
import {
  AddressLink,
  Age,
  BlockLink,
  linkClass,
  MethodBadge,
  TxLink
} from '@renderer/explorer/components/links'
import { TxTable } from '@renderer/explorer/components/tables'
import { Search } from '@renderer/explorer/components/Search'

// ~20 minutes of blocks at ~12.7 s per block: average block time, hashrate and recent miners
const RECENT_WINDOW = 100
// ~73 days; a single eth_getLogs over the protocol contracts
const ACTIVITY_WINDOW = 500_000

function NetworkStats(): JSX.Element {
  const { t, i18n } = useTranslation()
  const latest = useLatestBlock()
  const { data: blocks } = useRecentBlocks(RECENT_WINDOW)
  const { data: gasPrice } = useQuery({
    queryKey: ['explorer', 'gasPrice'],
    queryFn: getGasPrice,
    staleTime: 60_000
  })
  const pool = useQuery({
    queryKey: ['explorer', 'txpool', latest],
    queryFn: getTxPoolStatus,
    retry: false,
    enabled: latest !== undefined
  })
  const number = (value: number | bigint, digits = 0): string =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: digits }).format(value)

  let avgBlockTime: number | undefined
  let hashrate: number | undefined
  if (blocks && blocks.length > 1) {
    const newest = hexToNumber(blocks[0].timestamp)
    const oldest = hexToNumber(blocks[blocks.length - 1].timestamp)
    avgBlockTime = (newest - oldest) / (blocks.length - 1)
    hashrate = avgBlockTime > 0 ? hexToNumber(blocks[0].difficulty) / avgBlockTime : undefined
  }

  return (
    <div className="grid grid-cols-3 2xl:grid-cols-6 gap-3">
      <Stat
        label={t('explorer.blockHeight')}
        value={latest !== undefined ? number(latest) : undefined}
      />
      <Stat
        label={t('explorer.avgBlockTime')}
        value={avgBlockTime !== undefined ? `${number(avgBlockTime, 1)} s` : undefined}
      />
      <Stat
        label={t('explorer.hashrate')}
        value={hashrate !== undefined ? formatHashrate(hashrate, i18n.language) : undefined}
      />
      <Stat
        label={t('explorer.difficulty')}
        value={blocks?.[0] ? number(hexToBigInt(blocks[0].difficulty)) : undefined}
      />
      <Stat
        label={t('network.gasPrice')}
        value={
          gasPrice
            ? `${formatUnitsLocale(hexToBigInt(gasPrice), 9, i18n.language, 3)} Gwei`
            : undefined
        }
      />
      <Stat
        label={t('explorer.pendingTxs')}
        value={pool.isError ? '—' : pool.data ? number(hexToNumber(pool.data.pending)) : undefined}
      />
    </div>
  )
}

function LatestBlocks(): JSX.Element {
  const { t, i18n } = useTranslation()
  const { data, isError, refetch } = useRecentBlocks(RECENT_WINDOW)

  return (
    <Card title={t('explorer.latestBlocks')}>
      {isError && !data ? (
        <RpcErrorMessage onRetry={() => refetch()} />
      ) : !data ? (
        <Loading rows={10} />
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {data.slice(0, 10).map((block) => {
            const number = hexToNumber(block.number)
            const txs = block.transactions.length
            return (
              <li key={block.hash} className="flex items-center gap-3 py-3 text-sm">
                <div className="w-9 h-9 shrink-0 rounded-lg bg-card-2 flex items-center justify-center text-muted">
                  <MdViewInAr size={16} />
                </div>
                <div className="flex w-28 shrink-0 flex-col">
                  <BlockLink
                    block={number}
                    label={new Intl.NumberFormat(i18n.language).format(number)}
                  />
                  <span className="text-xs text-muted">
                    <Age seconds={hexToNumber(block.timestamp)} />
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 overflow-hidden">
                  <span className="text-xs text-muted">{t('explorer.miner')}</span>
                  <AddressLink address={block.miner} short />
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${txs > 0 ? 'bg-accent/15 text-accent font-semibold' : 'bg-card-2 text-muted'}`}
                >
                  {t('explorer.txsCount', { count: txs })}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function ProtocolActivity(): JSX.Element {
  const { t } = useTranslation()
  const latest = useLatestBlock()
  // refresh roughly every 10 blocks, not on every new block
  const bucket = latest !== undefined ? Math.floor(latest / 10) * 10 : undefined
  const activity = useQuery({
    queryKey: ['explorer', 'protocolActivity', bucket],
    queryFn: async () => {
      const events = (await getProtocolActivity(bucket!, ACTIVITY_WINDOW)).slice(0, 10)
      const timestamps = await getBlockTimestamps(events.map((event) => event.blockNumber))
      return events.map((event) => ({ ...event, timestamp: timestamps.get(event.blockNumber) }))
    },
    enabled: bucket !== undefined,
    staleTime: Infinity,
    placeholderData: (previous) => previous
  })

  return (
    <Card
      title={t('explorer.protocolActivity')}
      action={
        <Link to="/explorer/token" className={linkClass}>
          {t('explorer.rcToken')}
        </Link>
      }
    >
      {activity.isError && !activity.data ? (
        <RpcErrorMessage onRetry={() => activity.refetch()} />
      ) : !activity.data ? (
        <Loading rows={10} />
      ) : activity.data.length === 0 ? (
        <Empty>{t('explorer.noProtocolActivity')}</Empty>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {activity.data.map((event) => (
            <li
              key={`${event.transactionHash}:${event.logIndex}`}
              className="flex flex-col gap-1.5 py-3 text-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <MethodBadge name={event.name} />
                <AddressLink address={event.address} short />
              </div>
              <div className="flex flex-wrap items-center gap-x-3 text-xs text-muted">
                <TxLink hash={event.transactionHash} short />
                {event.timestamp ? <Age seconds={event.timestamp} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function LatestTransactions(): JSX.Element {
  const { t } = useTranslation()
  const { data } = useRecentBlocks(RECENT_WINDOW)
  const rows = (data ?? [])
    .flatMap((block) => block.transactions.map((tx) => ({ tx, timestamp: block.timestamp })))
    .slice(0, 10)

  return (
    <Card title={t('explorer.latestTxs')}>
      {!data ? (
        <Loading rows={6} />
      ) : rows.length === 0 ? (
        <Empty>{t('explorer.noRecentTxs', { count: data.length })}</Empty>
      ) : (
        <TxTable rows={rows} />
      )}
    </Card>
  )
}

function RecentMiners(): JSX.Element | null {
  const { t, i18n } = useTranslation()
  const { data } = useRecentBlocks(RECENT_WINDOW)
  if (!data || data.length === 0) return null

  const counts = new Map<string, number>()
  for (const block of data) counts.set(block.miner, (counts.get(block.miner) ?? 0) + 1)
  const miners = [...counts.entries()].sort((a, b) => b[1] - a[1])

  return (
    <Card
      title={t('explorer.recentMiners')}
      action={t('explorer.lastBlocks', { count: data.length })}
    >
      <ul className="flex flex-col gap-3 py-3">
        {miners.map(([miner, count]) => {
          const share = count / data.length
          return (
            <li key={miner} className="flex items-center gap-4 text-sm">
              <div className="w-[40%] shrink-0 min-w-0 truncate">
                <AddressLink address={miner} />
              </div>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-card-3">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${share * 100}%` }}
                />
              </div>
              <span className="w-36 shrink-0 text-right text-muted tabular-nums">
                {new Intl.NumberFormat(i18n.language, {
                  style: 'percent',
                  maximumFractionDigits: 1
                }).format(share)}{' '}
                · {t('explorer.blocksCount', { count })}
              </span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

export function ExplorerPage(): JSX.Element {
  const { t } = useTranslation()

  return (
    <ScreenPage pageTitle={t('explorer.title')} subtitle={t('explorer.subtitle')}>
      <Search large />
      <NetworkStats />
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <LatestBlocks />
        <ProtocolActivity />
      </div>
      <LatestTransactions />
      <RecentMiners />
    </ScreenPage>
  )
}

import { JSX, ReactNode, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { sintrop } from '@renderer/chains/sintrop'
import { useLatestBlock } from '@renderer/explorer/hooks'
import {
  getHistory,
  getMinerShares,
  getNodeInfo,
  HISTORY_RANGES,
  HistoryRange
} from '@renderer/explorer/lib/chain'
import { formatHashrate } from '@renderer/explorer/lib/format'
import { BLOCK_REWARD, UPCOMING_FORK } from '@renderer/explorer/lib/network'
import { getSelectedRpc, useActiveRpc } from '@renderer/services/rpcUrl'
import { Card, DataItem, Loading, RpcErrorMessage, Stat } from '@renderer/explorer/components/ui'
import { AddressLink } from '@renderer/explorer/components/links'
import { LineChart } from '@renderer/explorer/components/LineChart'

const RANGES = Object.keys(HISTORY_RANGES) as HistoryRange[]

function Row({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return <DataItem label={label}>{children}</DataItem>
}

function NodeCard(): JSX.Element {
  const { t, i18n } = useTranslation()
  const latest = useLatestBlock()
  const rpc = useActiveRpc()
  const node = useQuery({
    queryKey: ['explorer', 'nodeInfo', rpc],
    queryFn: getNodeInfo,
    staleTime: 60_000
  })
  const explorer = sintrop.blockExplorers.default.url

  return (
    <Card title={t('network.connection')}>
      <Row label={t('network.chainId')}>{sintrop.id}</Row>
      <Row label="RPC">
        {rpc}
        {rpc !== getSelectedRpc() && (
          <span className="ml-2 text-xs text-amber-300">{t('settingsPage.usingBackup')}</span>
        )}
      </Row>
      <Row label={t('network.client')}>
        <span className="font-mono text-xs">{node.data?.client ?? '—'}</span>
      </Row>
      <Row label={t('network.peers')}>{node.data?.peers ?? '—'}</Row>
      <Row label={t('network.sync')}>
        {node.data?.syncing === null || !node.data
          ? '—'
          : node.data.syncing
            ? t('network.syncing')
            : t('network.synced')}
      </Row>
      <Row label={t('network.latency')}>{node.data ? `${node.data.latencyMs} ms` : '—'}</Row>
      <Row label={t('network.currentBlock')}>
        {latest !== undefined ? new Intl.NumberFormat(i18n.language).format(latest) : '—'}
      </Row>
      <Row label={t('network.blockExplorer')}>
        <a href={explorer} target="_blank" rel="noreferrer" className="text-accent hover:underline">
          {explorer}
        </a>
      </Row>
    </Card>
  )
}

function ForkCard({
  latest,
  avgBlockTime
}: {
  latest?: number
  avgBlockTime?: number
}): JSX.Element | null {
  const { t, i18n } = useTranslation()
  if (latest !== undefined && latest >= UPCOMING_FORK.block) return null
  const number = (value: number): string => new Intl.NumberFormat(i18n.language).format(value)
  const remaining = latest !== undefined ? UPCOMING_FORK.block - latest : undefined
  const eta =
    remaining !== undefined && avgBlockTime
      ? new Date(Date.now() + remaining * avgBlockTime * 1000)
      : undefined
  const progress = latest !== undefined ? latest / UPCOMING_FORK.block : 0

  return (
    <Card title={t('network.forkTitle')}>
      <div className="flex flex-col gap-4 py-3">
        <p className="text-sm text-gray-200">
          {t('network.forkText', {
            block: number(UPCOMING_FORK.block),
            before: BLOCK_REWARD,
            after: UPCOMING_FORK.nextReward,
            era: number(UPCOMING_FORK.eraBlocks)
          })}
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <Stat label={t('network.forkBlock')} value={number(UPCOMING_FORK.block)} />
          <Stat
            label={t('network.forkRemaining')}
            value={remaining !== undefined ? number(remaining) : undefined}
          />
          <Stat
            label={t('network.forkEta')}
            value={eta ? eta.toLocaleDateString(i18n.language, { dateStyle: 'medium' }) : undefined}
            hint={t('network.forkEtaHint')}
          />
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-card-3">
          <div className="h-full rounded-full bg-accent" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </Card>
  )
}

function MinersCard(): JSX.Element {
  const { t, i18n } = useTranslation()
  const miners = useQuery({
    queryKey: ['explorer', 'minerShares'],
    queryFn: () => getMinerShares(),
    staleTime: 5 * 60_000
  })

  return (
    <Card
      title={t('network.miners24h')}
      action={miners.data ? t('network.minersHint', { sample: miners.data.sample }) : undefined}
    >
      {miners.isLoading ? (
        <Loading rows={3} />
      ) : miners.isError ? (
        <RpcErrorMessage onRetry={() => miners.refetch()} />
      ) : (
        <ul className="flex flex-col gap-3 py-3">
          {miners.data!.miners.map((miner) => (
            <li key={miner.miner} className="flex items-center gap-4 text-sm">
              <div className="w-[40%] shrink-0 min-w-0 truncate">
                <AddressLink address={miner.miner} />
              </div>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-card-3">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${miner.share * 100}%` }}
                />
              </div>
              <span className="w-44 shrink-0 text-right text-muted tabular-nums">
                {new Intl.NumberFormat(i18n.language, {
                  style: 'percent',
                  maximumFractionDigits: 1
                }).format(miner.share)}{' '}
                · {t('network.approxBlocks', { count: miner.blocks })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export function NetworkPage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const [range, setRange] = useState<HistoryRange>('7d')
  const latest = useLatestBlock()
  const history = useQuery({
    queryKey: ['explorer', 'history', range],
    queryFn: () => getHistory(range),
    staleTime: 5 * 60_000,
    placeholderData: (previous) => previous
  })

  const points = history.data ?? []
  const withTime = points.filter((p) => p.blockTime !== null && p.blockTime > 0)
  const first = points[0]
  const last = points[points.length - 1]
  const avgBlockTime =
    first && last && last.block > first.block
      ? (last.timestamp - first.timestamp) / (last.block - first.block)
      : undefined
  const difficulty = last?.difficulty
  const number = (value: number, options?: Intl.NumberFormatOptions): string =>
    new Intl.NumberFormat(i18n.language, options).format(value)
  const seconds = (value: number): string => `${number(value, { maximumFractionDigits: 1 })} s`
  const compact = (value: number): string =>
    number(value, { notation: 'compact', maximumFractionDigits: 1 })

  const charts = [
    {
      key: 'hashrate',
      title: t('explorer.hashrate'),
      data: withTime.map((p) => ({ x: p.timestamp, y: p.difficulty / p.blockTime! })),
      format: (v: number) => formatHashrate(v, i18n.language)
    },
    {
      key: 'difficulty',
      title: t('explorer.difficulty'),
      data: points.map((p) => ({ x: p.timestamp, y: p.difficulty })),
      format: compact
    },
    {
      key: 'blockTime',
      title: t('network.blockTime'),
      data: withTime.map((p) => ({ x: p.timestamp, y: p.blockTime! })),
      format: seconds,
      zeroBased: true
    }
  ]

  return (
    <ScreenPage pageTitle={t('menu.network')} subtitle={t('network.subtitle')}>
      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((value) => (
          <button
            key={value}
            onClick={() => setRange(value)}
            className={`px-4 h-9 rounded-xl text-sm font-semibold hover:cursor-pointer ${
              range === value
                ? 'bg-green-primary text-white'
                : 'bg-card-1 border border-border text-gray-300 hover:text-white'
            }`}
          >
            {t(`network.ranges.${value}`)}
          </button>
        ))}
        {history.isFetching && <span className="text-xs text-muted">{t('network.updating')}</span>}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        <Stat
          label={t('explorer.blockHeight')}
          value={latest !== undefined ? number(latest) : undefined}
        />
        <Stat
          label={t('explorer.avgBlockTime')}
          value={avgBlockTime ? seconds(avgBlockTime) : undefined}
          hint={t(`network.ranges.${range}`)}
        />
        <Stat
          label={t('explorer.hashrate')}
          value={
            avgBlockTime && difficulty
              ? formatHashrate(difficulty / avgBlockTime, i18n.language)
              : undefined
          }
          hint={t(`network.ranges.${range}`)}
        />
        <Stat
          label={t('explorer.difficulty')}
          value={difficulty ? number(difficulty) : undefined}
        />
        <Stat label={t('network.blockReward')} value={`${BLOCK_REWARD} SIN`} />
      </div>

      {history.isError && !history.data ? (
        <Card>
          <RpcErrorMessage onRetry={() => history.refetch()} />
        </Card>
      ) : (
        <div
          className={`grid grid-cols-1 xl:grid-cols-3 gap-4 ${history.isFetching && history.data ? 'opacity-60' : ''}`}
        >
          {charts.map((chart) => (
            <Card key={chart.key} title={chart.title}>
              <div className="py-3">
                {history.data ? (
                  <LineChart
                    points={chart.data}
                    formatValue={chart.format}
                    label={chart.title}
                    zeroBased={chart.zeroBased}
                  />
                ) : (
                  <div className="h-[200px] rounded bg-card-3 animate-pulse" />
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <ForkCard latest={latest} avgBlockTime={avgBlockTime} />
      <MinersCard />
      <NodeCard />
    </ScreenPage>
  )
}

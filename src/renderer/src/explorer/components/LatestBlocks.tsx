import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { MdViewInAr } from 'react-icons/md'
import { RECENT_WINDOW, useRecentBlocks } from '../hooks'
import { hexToNumber } from '../lib/format'
import { Card, Loading, RpcErrorMessage } from './ui'
import { AddressLink, Age, BlockLink, linkClass } from './links'

/** Latest mined blocks; follows the block watcher of the top bar. */
export function LatestBlocks({
  rows = 10,
  showLink
}: {
  rows?: number
  showLink?: boolean
}): JSX.Element {
  const { t, i18n } = useTranslation()
  const { data, isError, refetch } = useRecentBlocks(RECENT_WINDOW)

  return (
    <Card
      title={t('explorer.latestBlocks')}
      action={
        showLink && (
          <Link to="/explorer" className={linkClass}>
            {t('overview.openExplorer')}
          </Link>
        )
      }
    >
      {isError && !data ? (
        <RpcErrorMessage onRetry={() => refetch()} />
      ) : !data ? (
        <Loading rows={rows} />
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {data.slice(0, rows).map((block) => {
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

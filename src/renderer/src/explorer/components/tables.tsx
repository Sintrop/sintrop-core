import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { getBlockTimestamps } from '../lib/chain'
import { hexToBigInt, hexToNumber } from '../lib/format'
import { TransferEntry } from '../lib/protocol'
import { Transaction } from '../lib/types'
import {
  AddressLink,
  Age,
  Amount,
  Arrow,
  BlockLink,
  TokenAmount,
  TransferParty,
  TxLink
} from './links'

export function TxTable({
  rows,
  showBlock = true
}: {
  rows: { tx: Transaction; timestamp?: string }[]
  showBlock?: boolean
}): JSX.Element {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col divide-y divide-border">
      <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_minmax(0,1fr)] gap-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
        <span>{t('explorer.colHash')}</span>
        <span>
          {t('explorer.colFrom')} / {t('explorer.colTo')}
        </span>
        <span className="text-right">{t('explorer.colValue')}</span>
      </div>
      {rows.map(({ tx, timestamp }) => (
        <div
          key={tx.hash}
          className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_minmax(0,1fr)] items-center gap-4 py-3 text-sm"
        >
          <div className="flex min-w-0 flex-col gap-0.5">
            <TxLink hash={tx.hash} short />
            <span className="flex gap-2 text-xs text-muted">
              {showBlock && tx.blockNumber && <BlockLink block={hexToNumber(tx.blockNumber)} />}
              {timestamp && <Age seconds={hexToNumber(timestamp)} />}
            </span>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <AddressLink address={tx.from} short />
            <Arrow />
            {tx.to ? (
              <AddressLink address={tx.to} short />
            ) : (
              <span className="text-muted">{t('explorer.contractCreation')}</span>
            )}
          </div>
          <div className="text-right text-white">
            <Amount value={hexToBigInt(tx.value)} maxFractionDigits={4} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Token transfers, with direction relative to `perspective` when given. */
export function TransferTable({
  transfers,
  perspective
}: {
  transfers: TransferEntry[]
  perspective?: string
}): JSX.Element {
  const { t } = useTranslation()
  const blocks = transfers.map((transfer) => transfer.blockNumber)
  const { data: timestamps } = useQuery({
    queryKey: ['explorer', 'timestamps', blocks.join(',')],
    queryFn: () => getBlockTimestamps(blocks),
    staleTime: Infinity,
    enabled: blocks.length > 0
  })
  const me = perspective?.toLowerCase()

  return (
    <div className="flex flex-col divide-y divide-border">
      {transfers.map((transfer) => {
        const direction = !me ? null : transfer.from.toLowerCase() === me ? 'out' : 'in'
        const ts = timestamps?.get(transfer.blockNumber)
        return (
          <div
            key={`${transfer.transactionHash}:${transfer.logIndex}`}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] items-center gap-4 py-3 text-sm"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <TxLink hash={transfer.transactionHash} short />
              <span className="flex gap-2 text-xs text-muted">
                <BlockLink block={transfer.blockNumber} />
                {ts ? <Age seconds={ts} /> : null}
              </span>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              {direction && (
                <span
                  className={`rounded px-1.5 py-0.5 text-[11px] font-bold uppercase ${
                    direction === 'in'
                      ? 'bg-accent/15 text-accent'
                      : 'bg-amber-400/15 text-amber-300'
                  }`}
                >
                  {t(`explorer.${direction}`)}
                </span>
              )}
              <TransferParty address={transfer.from} kind="from" />
              <Arrow />
              <TransferParty address={transfer.to} kind="to" />
            </div>
            <div className="text-right font-semibold text-white">
              <TokenAmount token={transfer.token} value={transfer.value} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

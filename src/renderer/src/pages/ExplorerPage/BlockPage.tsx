import { JSX } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { fromRlp, hexToString } from 'viem'
import { MdChevronLeft, MdChevronRight } from 'react-icons/md'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { useLatestBlock } from '@renderer/explorer/hooks'
import { getBlockWithTxs } from '@renderer/explorer/lib/chain'
import { hexToBigInt, hexToNumber } from '@renderer/explorer/lib/format'
import {
  Card,
  CopyButton,
  DataItem,
  Empty,
  Loading,
  RpcErrorMessage
} from '@renderer/explorer/components/ui'
import { AddressLink, BlockLink, Timestamp } from '@renderer/explorer/components/links'
import { TxTable } from '@renderer/explorer/components/tables'

function decodeExtraData(hex: string): string {
  // geth-style extraData is RLP: [version, client, go version, os]
  try {
    const items = fromRlp(hex as `0x${string}`, 'hex')
    if (Array.isArray(items) && items.every((item) => typeof item === 'string')) {
      const [version, ...rest] = items as string[]
      const v = Number(BigInt(version === '0x' ? 0 : version))
      const parts = rest.map((item) => hexToString(item as `0x${string}`))
      return [parts[0], `v${v >> 16}.${(v >> 8) & 0xff}.${v & 0xff}`, ...parts.slice(1)].join(' · ')
    }
  } catch {
    // not RLP
  }
  try {
    const text = hexToString(hex as `0x${string}`)
      .replace(/[^\x20-\x7e]+/g, ' ')
      .trim()
    return text || hex
  } catch {
    return hex
  }
}

function NavButton({
  to,
  label,
  children
}: {
  to?: string
  label: string
  children: JSX.Element
}): JSX.Element {
  const className =
    'w-9 h-9 rounded-xl border border-border bg-card-1 flex items-center justify-center text-white'
  if (!to)
    return (
      <span className={`${className} opacity-40`} title={label}>
        {children}
      </span>
    )
  return (
    <Link to={to} className={`${className} hover:border-accent/40`} title={label}>
      {children}
    </Link>
  )
}

export function BlockPage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const { id = '' } = useParams()
  const latest = useLatestBlock()
  const number = (value: number | bigint): string =>
    new Intl.NumberFormat(i18n.language).format(value)

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['explorer', 'block', id],
    queryFn: () => getBlockWithTxs(id)
  })

  const blockNumber = data ? hexToNumber(data.number) : undefined
  const title =
    blockNumber !== undefined
      ? t('explorer.blockTitle', { number: number(blockNumber) })
      : t('explorer.block')

  return (
    <ScreenPage pageTitle={title} showBack>
      {isLoading ? (
        <Card>
          <Loading />
        </Card>
      ) : isError ? (
        <Card>
          <RpcErrorMessage onRetry={() => refetch()} />
        </Card>
      ) : !data ? (
        <Card>
          <Empty>{t('explorer.blockNotFound')}</Empty>
        </Card>
      ) : (
        <>
          <div className="flex gap-2">
            <NavButton
              to={blockNumber! > 0 ? `/explorer/block/${blockNumber! - 1}` : undefined}
              label={t('explorer.previous')}
            >
              <MdChevronLeft size={20} />
            </NavButton>
            <NavButton
              to={
                latest !== undefined && blockNumber! < latest
                  ? `/explorer/block/${blockNumber! + 1}`
                  : undefined
              }
              label={t('explorer.next')}
            >
              <MdChevronRight size={20} />
            </NavButton>
          </div>

          <Card title={t('explorer.overview')}>
            <DataItem label={t('explorer.hash')}>
              <span className="inline-flex items-center gap-2 font-mono break-all">
                {data.hash} <CopyButton value={data.hash} />
              </span>
            </DataItem>
            <DataItem label={t('explorer.timestamp')}>
              <Timestamp seconds={hexToNumber(data.timestamp)} />
            </DataItem>
            <DataItem label={t('explorer.miner')}>
              <AddressLink address={data.miner} copy />
            </DataItem>
            <DataItem label={t('explorer.transactions')}>
              {number(data.transactions.length)}
            </DataItem>
            <DataItem label={t('explorer.gasUsed')}>
              {number(hexToBigInt(data.gasUsed))} / {number(hexToBigInt(data.gasLimit))}
            </DataItem>
            <DataItem label={t('explorer.difficulty')}>
              {number(hexToBigInt(data.difficulty))}
            </DataItem>
            {data.totalDifficulty && (
              <DataItem label={t('explorer.totalDifficulty')}>
                {number(hexToBigInt(data.totalDifficulty))}
              </DataItem>
            )}
            <DataItem label={t('explorer.size')}>
              {t('explorer.bytes', { size: number(hexToNumber(data.size)) })}
            </DataItem>
            <DataItem label={t('explorer.parentHash')}>
              {blockNumber! > 0 ? (
                <BlockLink block={blockNumber! - 1} label={data.parentHash} />
              ) : (
                data.parentHash
              )}
            </DataItem>
            <DataItem label={t('explorer.extraData')}>{decodeExtraData(data.extraData)}</DataItem>
          </Card>

          <Card title={t('explorer.transactions')} action={number(data.transactions.length)}>
            {data.transactions.length === 0 ? (
              <Empty>{t('explorer.noTxsInBlock')}</Empty>
            ) : (
              <TxTable rows={data.transactions.map((tx) => ({ tx }))} showBlock={false} />
            )}
          </Card>
        </>
      )}
    </ScreenPage>
  )
}

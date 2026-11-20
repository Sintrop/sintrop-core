import { JSX, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router-dom'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { useLatestBlock } from '@renderer/explorer/hooks'
import {
  getBlock,
  getReceipt,
  getTransaction,
  traceTransaction
} from '@renderer/explorer/lib/chain'
import {
  decodeCall,
  decodeCustomError,
  decodeLog,
  decodeRevert,
  DecodedCall,
  extractTransfers
} from '@renderer/explorer/lib/decode'
import { hexToBigInt, hexToNumber } from '@renderer/explorer/lib/format'
import { CallTrace, Log } from '@renderer/explorer/lib/types'
import { Card, DataItem, Empty, Loading, RpcErrorMessage } from '@renderer/explorer/components/ui'
import {
  AddressLink,
  Amount,
  ArgList,
  Arrow,
  BlockLink,
  MethodBadge,
  Timestamp,
  TokenAmount,
  TransferParty
} from '@renderer/explorer/components/links'

function StatusTag({ status }: { status: 'success' | 'failed' | 'pending' }): JSX.Element {
  const { t } = useTranslation()
  const style =
    status === 'success'
      ? 'bg-accent/15 text-accent'
      : status === 'failed'
        ? 'bg-red-400/15 text-red-300'
        : 'bg-amber-400/15 text-amber-300'
  return (
    <span className={`inline-block rounded-full px-3 py-0.5 text-xs font-bold ${style}`}>
      {t(`explorer.status.${status}`)}
    </span>
  )
}

function useTrace(hash: string): ReturnType<typeof useQuery<CallTrace>> {
  return useQuery({
    queryKey: ['explorer', 'trace', hash],
    queryFn: () => traceTransaction(hash),
    staleTime: Infinity,
    retry: false
  })
}

function RevertReason({ hash }: { hash: string }): JSX.Element {
  const { t } = useTranslation()
  const { data, isLoading, isError } = useTrace(hash)
  if (isLoading) return <span className="text-muted">…</span>
  if (isError || !data) return <span className="text-muted">{t('explorer.traceUnavailable')}</span>
  if (data.revertReason) return <span className="text-red-300">{data.revertReason}</span>

  const decoded = decodeRevert(data.output)
  if (decoded.kind === 'error') return <span className="text-red-300">{decoded.message}</span>
  if (decoded.kind === 'panic')
    return <span className="text-red-300">{t('explorer.panic', { message: decoded.message })}</span>
  if (decoded.kind === 'custom') {
    const known = decodeCustomError(decoded.data)
    if (known) {
      return (
        <span className="flex flex-col gap-2">
          <MethodBadge name={known.name} />
          {known.args.length > 0 && <ArgList args={known.args} />}
        </span>
      )
    }
    return <span className="font-mono text-xs text-red-300 break-all">{decoded.data}</span>
  }
  return <span className="text-muted">{t('explorer.noReason')}</span>
}

function InputData({
  input,
  decoded
}: {
  input: string
  decoded: DecodedCall | null
}): JSX.Element {
  const { t } = useTranslation()
  const raw = (
    <pre className="max-h-48 overflow-auto rounded-lg bg-bg border border-border p-3 font-mono text-xs break-all whitespace-pre-wrap">
      {input}
    </pre>
  )
  if (!decoded) return raw
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <MethodBadge name={decoded.name} />
        <span className="font-mono text-xs text-muted break-all">{decoded.signature}</span>
      </div>
      <ArgList args={decoded.args} />
      <details className="text-sm">
        <summary className="cursor-pointer text-muted hover:text-white">
          {t('explorer.rawInput')}
        </summary>
        <div className="mt-2">{raw}</div>
      </details>
    </div>
  )
}

function EventLogs({ logs }: { logs: Log[] }): JSX.Element {
  const { t } = useTranslation()
  if (logs.length === 0) return <Empty>{t('explorer.noEvents')}</Empty>
  return (
    <ol className="flex flex-col divide-y divide-border">
      {logs.map((log) => {
        const decoded = decodeLog(log)
        return (
          <li key={log.logIndex} className="flex gap-3 py-4">
            <span className="w-7 h-7 shrink-0 rounded-full bg-card-2 text-xs text-muted flex items-center justify-center tabular-nums">
              {hexToNumber(log.logIndex)}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <MethodBadge name={decoded?.name ?? t('explorer.unknownEvent')} />
                <AddressLink address={log.address} short />
              </div>
              {decoded ? (
                <ArgList args={decoded.args} />
              ) : (
                <div className="flex flex-col gap-1 font-mono text-xs text-muted break-all">
                  {log.topics.map((topic, i) => (
                    <span key={i}>
                      [{i}] {topic}
                    </span>
                  ))}
                  <span>data {log.data}</span>
                </div>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function flatten(
  call: CallTrace,
  depth = 0,
  out: { call: CallTrace; depth: number }[] = []
): { call: CallTrace; depth: number }[] {
  for (const child of call.calls ?? []) {
    out.push({ call: child, depth })
    flatten(child, depth + 1, out)
  }
  return out
}

function InternalCalls({ hash }: { hash: string }): JSX.Element {
  const { t } = useTranslation()
  const { data, isLoading, isError } = useTrace(hash)
  if (isLoading) return <Loading rows={4} />
  if (isError || !data) return <Empty>{t('explorer.traceUnavailable')}</Empty>
  const calls = flatten(data)
  if (calls.length === 0) return <Empty>{t('explorer.noInternalCalls')}</Empty>

  return (
    <ol className="flex flex-col divide-y divide-border">
      {calls.map(({ call, depth }, i) => {
        const decoded = decodeCall(call.to, call.input)
        const value = hexToBigInt(call.value)
        return (
          <li
            key={i}
            className="flex flex-col gap-1.5 py-3 text-sm"
            style={{ paddingLeft: `${Math.min(depth, 6) * 1.25}rem` }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-card-2 px-1.5 py-0.5 font-mono text-[11px] text-muted">
                {call.type}
              </span>
              {decoded ? (
                <MethodBadge name={decoded.name} />
              ) : (
                call.input?.length >= 10 && <MethodBadge name={call.input.slice(0, 10)} />
              )}
              {call.error && <span className="text-xs text-red-300">{call.error}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <AddressLink address={call.from} short />
              <Arrow />
              {call.to ? (
                <AddressLink address={call.to} short />
              ) : (
                <span className="text-muted">—</span>
              )}
              {value > 0n && <Amount value={value} />}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function TxPage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const { hash = '' } = useParams()
  const latest = useLatestBlock()
  const [showCalls, setShowCalls] = useState(false)
  const number = (value: number | bigint): string =>
    new Intl.NumberFormat(i18n.language).format(value)

  const txQuery = useQuery({
    queryKey: ['explorer', 'tx', hash],
    queryFn: () => getTransaction(hash),
    // keep reading while the transaction is pending
    refetchInterval: (query) => (query.state.data && !query.state.data.blockNumber ? 12_000 : false)
  })
  const tx = txQuery.data
  const isMined = !!tx?.blockNumber
  const receiptQuery = useQuery({
    queryKey: ['explorer', 'receipt', hash],
    queryFn: () => getReceipt(hash),
    enabled: isMined,
    staleTime: Infinity
  })
  const blockQuery = useQuery({
    queryKey: ['explorer', 'header', tx?.blockNumber],
    queryFn: () => getBlock(tx!.blockNumber!),
    enabled: isMined,
    staleTime: Infinity
  })

  if (txQuery.isLoading) {
    return (
      <ScreenPage pageTitle={t('explorer.transaction')} showBack>
        <Card>
          <Loading />
        </Card>
      </ScreenPage>
    )
  }
  if (txQuery.isError || !tx) {
    return (
      <ScreenPage pageTitle={t('explorer.transaction')} showBack>
        <Card>
          {txQuery.isError ? (
            <RpcErrorMessage onRetry={() => txQuery.refetch()} />
          ) : (
            <Empty>{t('explorer.txNotFound')}</Empty>
          )}
        </Card>
      </ScreenPage>
    )
  }

  const receipt = receiptQuery.data
  const status = !isMined
    ? 'pending'
    : receipt
      ? hexToNumber(receipt.status) === 1
        ? 'success'
        : 'failed'
      : null
  const blockNumber = tx.blockNumber ? hexToNumber(tx.blockNumber) : null
  const confirmations =
    blockNumber !== null && latest !== undefined && latest >= blockNumber
      ? latest - blockNumber + 1
      : null
  const gasPrice = hexToBigInt(receipt?.effectiveGasPrice ?? tx.gasPrice)
  const fee = receipt ? hexToBigInt(receipt.gasUsed) * gasPrice : null
  const decoded = decodeCall(tx.to, tx.input)
  const transfers = receipt ? extractTransfers(receipt.logs) : []

  return (
    <ScreenPage pageTitle={t('explorer.transaction')} subtitle={hash} showBack>
      <Card title={t('explorer.overview')}>
        <DataItem label={t('explorer.statusLabel')}>
          {status ? <StatusTag status={status} /> : <span className="text-muted">…</span>}
        </DataItem>
        {status === 'failed' && (
          <DataItem label={t('explorer.revertReason')}>
            <RevertReason hash={hash} />
          </DataItem>
        )}
        {blockNumber !== null && (
          <DataItem label={t('explorer.block')}>
            <BlockLink block={blockNumber} label={number(blockNumber)} />
            {confirmations !== null && (
              <span className="ml-2 text-muted">
                {t('explorer.confirmations', { count: confirmations })}
              </span>
            )}
          </DataItem>
        )}
        {blockQuery.data && (
          <DataItem label={t('explorer.timestamp')}>
            <Timestamp seconds={hexToNumber(blockQuery.data.timestamp)} />
          </DataItem>
        )}
        <DataItem label={t('explorer.colFrom')}>
          <AddressLink address={tx.from} copy />
        </DataItem>
        {tx.to ? (
          <DataItem label={t('explorer.colTo')}>
            <AddressLink address={tx.to} copy />
          </DataItem>
        ) : (
          receipt?.contractAddress && (
            <DataItem label={t('explorer.contractCreated')}>
              <AddressLink address={receipt.contractAddress} copy />
            </DataItem>
          )
        )}
        {decoded && (
          <DataItem label={t('explorer.method')}>
            <MethodBadge name={decoded.name} />
          </DataItem>
        )}
        <DataItem label={t('explorer.colValue')}>
          <Amount value={hexToBigInt(tx.value)} maxFractionDigits={18} />
        </DataItem>
        {transfers.length > 0 && (
          <DataItem label={t('explorer.tokenTransfers', { count: transfers.length })}>
            <ul className="flex flex-col gap-2">
              {transfers.map((transfer, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <TransferParty address={transfer.from} kind="from" />
                  <Arrow />
                  <TransferParty address={transfer.to} kind="to" />
                  <span className="font-semibold">
                    <TokenAmount token={transfer.token} value={transfer.value} />
                  </span>
                </li>
              ))}
            </ul>
          </DataItem>
        )}
        {fee !== null && (
          <DataItem label={t('explorer.fee')}>
            <Amount value={fee} maxFractionDigits={18} />
          </DataItem>
        )}
      </Card>

      <Card title={t('explorer.details')}>
        <DataItem label={t('network.gasPrice')}>
          <Amount value={gasPrice} decimals={9} symbol="Gwei" maxFractionDigits={9} />
        </DataItem>
        <DataItem label={t('explorer.gasUsage')}>
          {receipt ? number(hexToBigInt(receipt.gasUsed)) : '—'} / {number(hexToBigInt(tx.gas))}
        </DataItem>
        <DataItem label={t('explorer.nonce')}>{number(hexToBigInt(tx.nonce))}</DataItem>
        <DataItem label={t('explorer.input')}>
          <InputData input={tx.input} decoded={decoded} />
        </DataItem>
      </Card>

      {receipt && (
        <Card title={t('explorer.events')} action={receipt.logs.length}>
          <EventLogs logs={receipt.logs} />
        </Card>
      )}

      {isMined && (
        <Card title={t('explorer.internalCalls')}>
          {showCalls ? (
            <InternalCalls hash={hash} />
          ) : (
            <div className="py-3">
              <button
                onClick={() => setShowCalls(true)}
                className="px-4 h-9 rounded-xl bg-card-2 border border-border text-white text-sm font-semibold hover:cursor-pointer"
              >
                {t('explorer.loadInternalCalls')}
              </button>
            </div>
          )}
        </Card>
      )}
    </ScreenPage>
  )
}

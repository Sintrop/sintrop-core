import { JSX, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { getAddress } from 'viem'
import { Jazzicon } from '@ukstv/jazzicon-react'
import { MdArrowForward, MdDescription } from 'react-icons/md'
import { contractName, DecodedArg, ArgValue as Value } from '../lib/decode'
import { formatUnitsLocale, relativeTime, shortenHash } from '../lib/format'
import { RC_DECIMALS, RC_SYMBOL, rcToken } from '../lib/protocol'
import { CopyButton } from './ui'

export const linkClass = 'text-accent hover:underline underline-offset-2'
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000'

function checksum(address: string): string {
  try {
    return getAddress(address)
  } catch {
    return address
  }
}

export function AddressLink({
  address,
  short,
  copy
}: {
  address: string
  short?: boolean
  copy?: boolean
}): JSX.Element {
  const value = checksum(address)
  const name = contractName(value)

  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-2">
      {name ? (
        <span className="w-[18px] h-[18px] rounded-full bg-accent/15 text-accent flex items-center justify-center shrink-0">
          <MdDescription size={11} />
        </span>
      ) : (
        <Jazzicon address={value} className="w-[18px] h-[18px] shrink-0" />
      )}
      <Link
        to={`/explorer/address/${value}`}
        className={`${linkClass} min-w-0 ${name ? '' : 'font-mono text-sm'} ${short ? 'whitespace-nowrap' : 'break-all'}`}
        title={value}
      >
        {name ? (
          <>
            <span className="font-semibold">{name}</span>
            {!short && <span className="ml-2 font-mono text-sm text-muted">{value}</span>}
          </>
        ) : short ? (
          shortenHash(value, 6, 4)
        ) : (
          value
        )}
      </Link>
      {copy && <CopyButton value={value} />}
    </span>
  )
}

export function BlockLink({
  block,
  label
}: {
  block: number | bigint | string
  label?: string
}): JSX.Element {
  return (
    <Link to={`/explorer/block/${block.toString()}`} className={`${linkClass} tabular-nums`}>
      {label ?? block.toString()}
    </Link>
  )
}

export function TxLink({
  hash,
  short,
  copy
}: {
  hash: string
  short?: boolean
  copy?: boolean
}): JSX.Element {
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1">
      <Link
        to={`/explorer/tx/${hash}`}
        className={`${linkClass} font-mono text-sm ${short ? 'whitespace-nowrap' : 'break-all'}`}
        title={hash}
      >
        {short ? shortenHash(hash, 8, 6) : hash}
      </Link>
      {copy && <CopyButton value={hash} />}
    </span>
  )
}

/** Transfer counterpart: the zero address becomes a "burn" or "mint" pill. */
export function TransferParty({
  address,
  kind
}: {
  address: string
  kind: 'from' | 'to'
}): JSX.Element {
  const { t } = useTranslation()
  if (address.toLowerCase() === ZERO_ADDRESS) {
    return (
      <span
        className="rounded-full bg-red-400/10 px-2 py-0.5 text-xs font-semibold text-red-300"
        title={ZERO_ADDRESS}
      >
        {kind === 'to' ? t('explorer.burn') : t('explorer.mint')}
      </span>
    )
  }
  return <AddressLink address={address} short />
}

export function Arrow(): JSX.Element {
  return <MdArrowForward size={14} className="text-muted shrink-0" />
}

export function Amount({
  value,
  decimals = 18,
  symbol = 'SIN',
  maxFractionDigits = 6
}: {
  value: bigint
  decimals?: number
  symbol?: string
  maxFractionDigits?: number
}): JSX.Element {
  const { i18n } = useTranslation()
  return (
    <span className="tabular-nums">
      {formatUnitsLocale(value, decimals, i18n.language, maxFractionDigits)} {symbol}
    </span>
  )
}

export function TokenAmount({ token, value }: { token: string; value: bigint }): JSX.Element {
  const isRc = rcToken && token.toLowerCase() === rcToken.address.toLowerCase()
  return isRc ? (
    <Amount value={value} decimals={RC_DECIMALS} symbol={RC_SYMBOL} maxFractionDigits={4} />
  ) : (
    <span className="tabular-nums">
      {value.toString()} <AddressLink address={token} short />
    </span>
  )
}

/** Relative age that refreshes every few seconds. */
export function Age({ seconds }: { seconds: number }): JSX.Element {
  const { i18n } = useTranslation()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000)
    return () => clearInterval(id)
  }, [])
  const date = new Date(seconds * 1000)
  return (
    <time
      dateTime={date.toISOString()}
      title={date.toLocaleString(i18n.language)}
      className="whitespace-nowrap"
    >
      {relativeTime(seconds, i18n.language, now)}
    </time>
  )
}

export function Timestamp({ seconds }: { seconds: number }): JSX.Element {
  const { i18n } = useTranslation()
  return (
    <span>
      <Age seconds={seconds} />
      <span className="text-muted">
        {' '}
        · {new Date(seconds * 1000).toLocaleString(i18n.language)}
      </span>
    </span>
  )
}

export function MethodBadge({ name }: { name: string }): JSX.Element {
  return (
    <span className="inline-block rounded-md bg-accent/15 px-2 py-0.5 font-mono text-xs font-semibold text-accent">
      {name}
    </span>
  )
}

// protocol amounts are RC with 18 decimals; show them formatted next to the raw integer
const AMOUNT_NAME = /amount|value|tokens|balance|total/i
const MIN_AMOUNT = 10n ** 12n

function isArgList(value: Value): value is DecodedArg[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    typeof value[0] === 'object' &&
    value[0] !== null &&
    'type' in (value[0] as object)
  )
}

export function ArgValue({
  value,
  type,
  name
}: {
  value: Value
  type: string
  name?: string
}): JSX.Element {
  const { i18n } = useTranslation()
  if (value === null) return <span className="text-muted">null</span>
  if (isArgList(value)) return <ArgList args={value} nested />
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-muted">[]</span>
    const child = type.replace(/\[\d*\]$/, '')
    return (
      <ol className="flex flex-col gap-1 border-l border-border pl-3">
        {value.map((item, i) => (
          <li key={i}>
            <ArgValue value={item} type={child} />
          </li>
        ))}
      </ol>
    )
  }
  if (type === 'address' && typeof value === 'string') return <AddressLink address={value} short />
  if (typeof value === 'bigint') {
    if (rcToken && name && AMOUNT_NAME.test(name) && value >= MIN_AMOUNT) {
      return (
        <span className="flex flex-col">
          <span className="font-semibold">
            <Amount value={value} decimals={RC_DECIMALS} symbol={RC_SYMBOL} />
          </span>
          <span className="font-mono text-xs text-muted tabular-nums">{value.toString()}</span>
        </span>
      )
    }
    return (
      <span className="tabular-nums">{new Intl.NumberFormat(i18n.language).format(value)}</span>
    )
  }
  if (typeof value === 'boolean') return <span>{value ? 'true' : 'false'}</span>
  return <span className="font-mono text-xs break-all">{String(value)}</span>
}

export function ArgList({ args, nested }: { args: DecodedArg[]; nested?: boolean }): JSX.Element {
  if (args.length === 0) return <span className="text-sm text-muted">()</span>
  return (
    <dl
      className={
        nested ? 'flex flex-col gap-1.5 border-l border-border pl-3' : 'flex flex-col gap-1.5'
      }
    >
      {args.map((arg, i) => (
        <div key={i} className="flex flex-col gap-0.5 text-sm sm:flex-row sm:gap-3">
          <dt className="shrink-0 font-mono text-xs text-muted sm:w-44 sm:pt-0.5">
            {arg.name} <span className="opacity-70">{arg.type}</span>
          </dt>
          <dd className="min-w-0">
            <ArgValue value={arg.value} type={arg.type} name={arg.name} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

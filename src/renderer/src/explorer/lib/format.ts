export function hexToBigInt(value?: string | null): bigint {
  if (!value || value === '0x') return 0n
  return BigInt(value)
}

export function hexToNumber(value?: string | null): number {
  return Number(hexToBigInt(value))
}

export function numberToHex(value: number | bigint): string {
  return '0x' + value.toString(16)
}

/** Formats an integer amount with `decimals` places without floating point, keeping every digit. */
export function formatUnitsLocale(
  value: bigint,
  decimals: number,
  locale: string,
  maxFractionDigits = 6
): string {
  const negative = value < 0n
  const abs = negative ? -value : value
  const base = 10n ** BigInt(decimals)
  const integer = abs / base
  const fraction = (abs % base)
    .toString()
    .padStart(decimals, '0')
    .slice(0, maxFractionDigits)
    .replace(/0+$/, '')

  const integerText = new Intl.NumberFormat(locale).format(integer)
  const decimalSeparator =
    new Intl.NumberFormat(locale).formatToParts(1.1).find((p) => p.type === 'decimal')?.value ?? '.'

  let text = fraction ? `${integerText}${decimalSeparator}${fraction}` : integerText
  if (!fraction && integer === 0n && abs > 0n) {
    text = `<${new Intl.NumberFormat(locale, { maximumFractionDigits: maxFractionDigits }).format(10 ** -maxFractionDigits)}`
  }

  return negative ? `-${text}` : text
}

export function shortenHash(value: string, start = 10, end = 8): string {
  if (value.length <= start + end + 1) return value
  return `${value.slice(0, start)}…${value.slice(-end)}`
}

export function formatHashrate(hashesPerSecond: number, locale: string): string {
  const units = ['H/s', 'kH/s', 'MH/s', 'GH/s', 'TH/s', 'PH/s']
  let value = hashesPerSecond
  let unit = 0
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000
    unit++
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)} ${units[unit]}`
}

/** Relative time ("3 min ago") in the current language. */
export function relativeTime(seconds: number, locale: string, now = Date.now()): string {
  const diff = Math.round(seconds - now / 1000)
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const abs = Math.abs(diff)
  if (abs < 60) return format.format(diff, 'second')
  if (abs < 3600) return format.format(Math.round(diff / 60), 'minute')
  if (abs < 86_400) return format.format(Math.round(diff / 3600), 'hour')
  if (abs < 30 * 86_400) return format.format(Math.round(diff / 86_400), 'day')
  if (abs < 365 * 86_400) return format.format(Math.round(diff / (30 * 86_400)), 'month')
  return format.format(Math.round(diff / (365 * 86_400)), 'year')
}

export function detectInputType(value: string): 'address' | 'hash' | 'blockNumber' | 'unknown' {
  const trimmed = value.trim()
  if (/^0x[0-9a-f]{40}$/i.test(trimmed)) return 'address'
  if (/^0x[0-9a-f]{64}$/i.test(trimmed)) return 'hash'
  if (/^\d+$/.test(trimmed) && Number.isSafeInteger(Number(trimmed))) return 'blockNumber'
  return 'unknown'
}

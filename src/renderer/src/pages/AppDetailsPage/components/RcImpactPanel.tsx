import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Abi, formatUnits } from 'viem'
import { useAccount } from 'wagmi'
import { MdVerified } from 'react-icons/md'
import { useLatestBlock } from '@renderer/explorer/hooks'
import { Card, RpcErrorMessage, Stat } from '@renderer/explorer/components/ui'
import {
  getRcImpact,
  getRcWallet,
  impactOf,
  OFFSET_UNITS,
  OffsetUnit,
  rcContract,
  toRc
} from '@renderer/services/rcImpact'
import { keepAcrossBlocks, parseAmount, toInput, useTx } from '@renderer/sinswap/hooks'
import { openWalletChooser } from '@renderer/wallet/chooserStore'

const button =
  'h-11 px-5 rounded-xl bg-green-primary hover:bg-green-hover text-white text-sm font-semibold hover:cursor-pointer disabled:opacity-40 disabled:cursor-default'

/** Impact that backs the Regeneration Credit, and the offset made by burning RC. */
export function RcImpactPanel(): JSX.Element {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const { address, isConnected } = useAccount()
  const block = useLatestBlock()
  const [unit, setUnit] = useState<OffsetUnit>('rc')
  const [text, setText] = useState('')
  const [understood, setUnderstood] = useState(false)

  const impact = useQuery({
    queryKey: ['rcImpact', 'totals', block],
    queryFn: getRcImpact,
    placeholderData: keepPreviousData
  })
  const walletKey = ['rcImpact', 'wallet', address, block]
  const wallet = useQuery({
    queryKey: walletKey,
    queryFn: () => getRcWallet(address!),
    enabled: !!address,
    placeholderData: keepAcrossBlocks(walletKey)
  })
  const tx = useTx(() => {
    setText('')
    setUnderstood(false)
    queryClient.invalidateQueries({ queryKey: ['rcImpact'] })
  })

  const number = (value: number, options?: Intl.NumberFormatOptions): string =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2, ...options }).format(value)
  const significant = (value: number): string =>
    number(value, { maximumFractionDigits: undefined, maximumSignificantDigits: 3 })
  const units = (value: bigint): number => Number(formatUnits(value, 18))
  const carbon = (grams: number): string =>
    grams >= 1e6
      ? `${number(grams / 1e6)} t`
      : grams >= 1000
        ? `${number(grams / 1000)} kg`
        : `${number(grams)} g`
  const area = (meters: number): string =>
    meters >= 10_000 ? `${number(meters / 10_000)} ha` : `${significant(meters)} m²`

  const { total, perToken, certified } = impact.data ?? {}
  const typed = parseAmount(text, 18)
  const amount = typed && perToken ? toRc(typed, unit, perToken) : undefined
  const tooMuch = !!amount && !!wallet.data && amount > wallet.data.balance

  function offset(): void {
    if (!amount) return
    tx.run([
      {
        label: '',
        address: rcContract.address,
        abi: rcContract.abi as Abi,
        functionName: 'burnTokens',
        args: () => [amount]
      }
    ])
  }

  return (
    <section className="flex flex-col gap-4">
      {impact.isError && !impact.data && (
        <RpcErrorMessage
          onRetry={() => queryClient.invalidateQueries({ queryKey: ['rcImpact'] })}
        />
      )}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat label={t('rcImpact.carbon')} value={total && carbon(Number(total.carbon))} />
        <Stat label={t('rcImpact.trees')} value={total && number(Number(total.trees))} />
        <Stat label={t('rcImpact.species')} value={total && number(Number(total.species))} />
        <Stat label={t('rcImpact.area')} value={total && area(Number(total.area))} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <Card title={t('rcImpact.perTokenTitle')}>
          <div className="flex flex-col divide-y divide-border">
            <Row label={t('rcImpact.carbon')} value={perToken && carbon(units(perToken.carbon))} />
            <Row
              label={t('rcImpact.trees')}
              value={perToken && significant(units(perToken.trees))}
            />
            <Row
              label={t('rcImpact.species')}
              value={perToken && significant(units(perToken.species))}
            />
            <Row label={t('rcImpact.area')} value={perToken && area(units(perToken.area))} />
            <Row
              label={t('rcImpact.certified')}
              value={certified !== undefined ? `${number(units(certified))} RC` : undefined}
            />
          </div>
          <p className="py-3 text-xs text-muted">{t('rcImpact.note')}</p>
        </Card>

        <Card title={t('rcImpact.offsetTitle')}>
          <div className="flex flex-col gap-3 py-3">
            <p className="text-sm text-muted">{t('rcImpact.offsetText')}</p>
            {isConnected ? (
              <>
                {!!wallet.data?.certificate && (
                  <p className="flex items-center gap-2 text-sm text-accent font-semibold">
                    <MdVerified size={18} className="shrink-0" />
                    {t('rcImpact.certificate', {
                      amount: number(units(wallet.data.certificate))
                    })}
                  </p>
                )}
                <div className="flex gap-2">
                  <input
                    className="flex-1 min-w-0 h-11 px-3 rounded-xl bg-card-2 border border-border text-white font-semibold outline-none placeholder:text-muted focus:border-accent/50"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="0"
                    inputMode="decimal"
                    aria-label={t('rcImpact.amount')}
                  />
                  <div className="flex p-1 rounded-xl bg-card-2 border border-border">
                    {OFFSET_UNITS.map((item) => (
                      <button
                        key={item}
                        className={`px-3 rounded-lg text-sm font-semibold hover:cursor-pointer ${
                          item === unit ? 'bg-card-3 text-white' : 'text-muted hover:text-white'
                        }`}
                        onClick={() => setUnit(item)}
                      >
                        {t(`rcImpact.unit.${item}`)}
                      </button>
                    ))}
                  </div>
                </div>
                {wallet.data && (
                  <div className="flex items-center gap-2 text-xs text-muted">
                    {t('rcImpact.balance', { amount: number(units(wallet.data.balance)) })}
                    {wallet.data.balance > 0n && (
                      <button
                        className="text-accent font-semibold hover:cursor-pointer"
                        onClick={() => {
                          setUnit('rc')
                          setText(toInput(wallet.data!.balance, 18))
                        }}
                      >
                        {t('rcImpact.max')}
                      </button>
                    )}
                  </div>
                )}
                {amount && perToken && (
                  <p className="text-sm text-gray-200">
                    {t('rcImpact.result', {
                      rc: number(units(amount)),
                      carbon: carbon(units(impactOf(amount, perToken.carbon))),
                      trees: significant(units(impactOf(amount, perToken.trees)))
                    })}
                  </p>
                )}
                {tooMuch && <p className="text-xs text-red-300">{t('rcImpact.noBalance')}</p>}
                <label className="flex items-start gap-2 text-sm text-gray-200 hover:cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1 accent-green-primary"
                    checked={understood}
                    onChange={(e) => setUnderstood(e.target.checked)}
                  />
                  {t('rcImpact.understood')}
                </label>
                <button
                  className={button}
                  disabled={!amount || !wallet.data || tooMuch || !understood}
                  onClick={offset}
                >
                  {t('rcImpact.offset')}
                </button>
              </>
            ) : (
              <button className={button} onClick={() => openWalletChooser()}>
                {t('header.connectWallet')}
              </button>
            )}
            <p className="text-xs text-muted">{t('rcImpact.supporters')}</p>
          </div>
        </Card>
      </div>
      {tx.loading}
    </section>
  )
}

function Row({ label, value }: { label: string; value?: string }): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <span className="text-muted">{label}</span>
      <span className="text-white font-semibold">{value ?? '…'}</span>
    </div>
  )
}

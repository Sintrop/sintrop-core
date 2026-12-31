import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { useAccount } from 'wagmi'
import { MdSwapVert, MdWarningAmber } from 'react-icons/md'
import { useLatestBlock } from '@renderer/explorer/hooks'
import {
  allowance,
  balanceOf,
  deadline,
  getPool,
  isSin,
  midPrice,
  poolAddress,
  priceImpact,
  quote,
  sinswap,
  Token,
  withSlippage
} from '@renderer/sinswap/sinswap'
import { input, primary, TokenSelect } from './shared'
import {
  approveStep,
  keepAcrossBlocks,
  parseAmount,
  toInput,
  useFormat,
  useTx
} from '@renderer/sinswap/hooks'
import { openWalletChooser } from '@renderer/wallet/chooserStore'

const SLIPPAGES = [0.001, 0.005, 0.01]

export function SwapCard({
  tokens,
  onAddToken
}: {
  tokens: Token[]
  onAddToken: (token: Token) => void
}): JSX.Element {
  const { t, i18n } = useTranslation()
  const format = useFormat()
  const { address, isConnected } = useAccount()
  const block = useLatestBlock()
  const [tokenIn, setTokenIn] = useState(tokens[0])
  const [tokenOut, setTokenOut] = useState(tokens[1] ?? tokens[0])
  const [value, setValue] = useState('')
  const [slippage, setSlippage] = useState(0.005)
  const tx = useTx(() => setValue(''))

  const amountIn = parseAmount(value, tokenIn.decimals)
  const samePair = tokenIn.address === tokenOut.address

  const pool = useQuery({
    queryKey: ['sinswap', 'pool', tokenIn.address, tokenOut.address, block],
    queryFn: () => getPool(tokenIn, tokenOut),
    enabled: !samePair,
    placeholderData: keepAcrossBlocks(['sinswap', 'pool', tokenIn.address, tokenOut.address, block])
  })
  const out = useQuery({
    queryKey: ['sinswap', 'quote', tokenIn.address, tokenOut.address, amountIn?.toString(), block],
    queryFn: () => quote(amountIn!, tokenIn, tokenOut),
    enabled: !!amountIn && !!pool.data && pool.data.reserveA > 0n,
    retry: false,
    placeholderData: keepAcrossBlocks([
      'sinswap',
      'quote',
      tokenIn.address,
      tokenOut.address,
      amountIn?.toString(),
      block
    ])
  })
  const balances = useQuery({
    queryKey: ['sinswap', 'balances', address, tokenIn.address, tokenOut.address, block],
    queryFn: async () => [await balanceOf(tokenIn, address!), await balanceOf(tokenOut, address!)],
    enabled: !!address,
    placeholderData: keepAcrossBlocks([
      'sinswap',
      'balances',
      address,
      tokenIn.address,
      tokenOut.address,
      block
    ])
  })
  const approved = useQuery({
    queryKey: ['sinswap', 'allowance', address, tokenIn.address, block],
    queryFn: () => allowance(tokenIn.address, address!, sinswap!.router.address),
    enabled: !!address && !isSin(tokenIn),
    placeholderData: keepAcrossBlocks(['sinswap', 'allowance', address, tokenIn.address, block])
  })

  const amountOut = out.data
  const minOut = amountOut ? withSlippage(amountOut, slippage) : undefined
  const impact =
    pool.data && amountIn && amountOut ? priceImpact(pool.data, amountIn, amountOut) : 0
  const insufficient = !!amountIn && !!balances.data && amountIn > balances.data[0]
  const needsApproval = !isSin(tokenIn) && !!amountIn && (approved.data ?? 0n) < amountIn
  const noLiquidity =
    !samePair && pool.data !== undefined && (!pool.data || pool.data.reserveA === 0n)
  const percent = (value: number): string =>
    new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 2 }).format(
      value
    )

  function swap(): void {
    if (!amountIn || !minOut || !address || !sinswap) return
    const path = [poolAddress(tokenIn), poolAddress(tokenOut)]
    const step = { ...sinswap.router, label: t('sinswap.swap') }
    tx.run([
      ...(needsApproval
        ? [approveStep(t('sinswap.approve', { token: tokenIn.symbol }), tokenIn.address, amountIn)]
        : []),
      isSin(tokenIn)
        ? {
            ...step,
            functionName: 'swapExactETHForTokens',
            args: () => [minOut, path, address, deadline()],
            value: amountIn
          }
        : {
            ...step,
            functionName: isSin(tokenOut) ? 'swapExactTokensForETH' : 'swapExactTokensForTokens',
            args: () => [amountIn, minOut, path, address, deadline()]
          }
    ])
  }

  function flip(): void {
    setTokenIn(tokenOut)
    setTokenOut(tokenIn)
    setValue(amountOut ? toInput(amountOut, tokenOut.decimals) : '')
  }

  return (
    <div className="flex flex-col gap-3 p-6 rounded-2xl bg-card-1 border border-border max-w-[520px]">
      <div className="flex flex-col gap-2 p-4 rounded-xl bg-bg border border-border">
        <div className="flex justify-between text-xs text-muted">
          <span>{t('sinswap.youPay')}</span>
          {balances.data && (
            <button
              className="hover:text-white hover:cursor-pointer"
              onClick={() => setValue(toInput(balances.data[0], tokenIn.decimals))}
            >
              {t('sinswap.balance', { value: format(balances.data[0], tokenIn.decimals, 4) })}
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <input
            className={`${input} text-lg font-bold`}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="0"
            inputMode="decimal"
          />
          <TokenSelect tokens={tokens} value={tokenIn} onChange={setTokenIn} onAdd={onAddToken} />
        </div>
      </div>

      <button
        onClick={flip}
        className="self-center w-9 h-9 -my-1 rounded-xl bg-card-3 border border-border text-white flex items-center justify-center hover:cursor-pointer"
      >
        <MdSwapVert size={20} />
      </button>

      <div className="flex flex-col gap-2 p-4 rounded-xl bg-bg border border-border">
        <div className="flex justify-between text-xs text-muted">
          <span>{t('sinswap.youReceive')}</span>
          {balances.data && (
            <span>
              {t('sinswap.balance', { value: format(balances.data[1], tokenOut.decimals, 4) })}
            </span>
          )}
        </div>
        <div className="flex gap-2 items-center">
          <p className="flex-1 h-10 px-3 flex items-center text-lg font-bold text-white">
            {amountOut ? format(amountOut, tokenOut.decimals) : '0'}
          </p>
          <TokenSelect tokens={tokens} value={tokenOut} onChange={setTokenOut} onAdd={onAddToken} />
        </div>
      </div>

      {pool.data && pool.data.reserveA > 0n && (
        <div className="flex flex-col gap-1 text-sm">
          <div className="flex justify-between text-muted">
            <span>{t('sinswap.price')}</span>
            <span className="text-white">
              1 {tokenIn.symbol} ={' '}
              {new Intl.NumberFormat(i18n.language, { maximumSignificantDigits: 6 }).format(
                midPrice(pool.data)
              )}{' '}
              {tokenOut.symbol}
            </span>
          </div>
          {amountOut && (
            <>
              <div className="flex justify-between text-muted">
                <span>{t('sinswap.minimumReceived')}</span>
                <span className="text-white">
                  {format(minOut!, tokenOut.decimals)} {tokenOut.symbol}
                </span>
              </div>
              <div className="flex justify-between text-muted">
                <span>{t('sinswap.priceImpact')}</span>
                <span className={impact > 0.05 ? 'text-amber-300 font-semibold' : 'text-white'}>
                  {percent(impact)}
                </span>
              </div>
            </>
          )}
          <div className="flex justify-between text-muted">
            <span>{t('sinswap.fee')}</span>
            <span className="text-white">{percent(0.003)}</span>
          </div>
          <div className="flex items-center justify-between text-muted">
            <span>{t('sinswap.slippage')}</span>
            <div className="flex gap-1">
              {SLIPPAGES.map((item) => (
                <button
                  key={item}
                  onClick={() => setSlippage(item)}
                  className={`px-2 h-7 rounded-lg text-xs font-semibold hover:cursor-pointer ${slippage === item ? 'bg-card-3 text-white' : 'text-muted'}`}
                >
                  {percent(item)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {impact > 0.05 && (
        <p className="flex items-center gap-2 p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 text-sm text-amber-100">
          <MdWarningAmber size={18} className="text-amber-300 shrink-0" />
          {t('sinswap.highImpact')}
        </p>
      )}
      {noLiquidity && <p className="text-sm text-muted">{t('sinswap.noLiquidity')}</p>}
      {samePair && <p className="text-sm text-muted">{t('sinswap.sameToken')}</p>}

      {needsApproval && !insufficient && amountOut && isConnected && (
        <p className="text-sm text-gray-200">{t('sinswap.confirmations', { count: 2 })}</p>
      )}

      {!isConnected ? (
        <button className={primary} onClick={() => openWalletChooser()}>
          {t('header.connectWallet')}
        </button>
      ) : (
        <button
          className={primary}
          disabled={!amountOut || !balances.data || insufficient || samePair}
          onClick={swap}
        >
          {insufficient ? t('overview.insufficientBalance') : t('sinswap.swap')}
        </button>
      )}
      {tx.loading}
    </div>
  )
}

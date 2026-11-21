import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { useAccount, useConnect } from 'wagmi'
import { MdWarningAmber } from 'react-icons/md'
import { useLatestBlock } from '@renderer/explorer/hooks'
import {
  allowance,
  balanceOf,
  deadline,
  erc20Abi,
  getPool,
  isSin,
  pairAbi,
  readMany,
  sinswap,
  Token,
  withSlippage
} from '@renderer/sinswap/sinswap'
import { input, primary, TokenSelect } from './shared'
import { parseAmount, toInput, useFormat, useTx } from '@renderer/sinswap/hooks'

const SLIPPAGE = 0.01
const PERCENTS = [25, 50, 75, 100]

export function LiquidityCard({
  tokens,
  onAddToken
}: {
  tokens: Token[]
  onAddToken: (token: Token) => void
}): JSX.Element {
  const { t, i18n } = useTranslation()
  const format = useFormat()
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const block = useLatestBlock()
  const [tokenA, setTokenA] = useState(tokens[0])
  const [tokenB, setTokenB] = useState(tokens[1] ?? tokens[0])
  const [valueA, setValueA] = useState('')
  const [valueB, setValueB] = useState('')
  const [percent, setPercent] = useState(0)
  const approval = useTx()
  const tx = useTx(() => {
    setValueA('')
    setValueB('')
    setPercent(0)
  })
  const samePair = tokenA.address === tokenB.address

  const pool = useQuery({
    queryKey: ['sinswap', 'pool', tokenA.address, tokenB.address, block],
    queryFn: () => getPool(tokenA, tokenB),
    enabled: !samePair,
    placeholderData: (previous) => previous
  })
  const hasReserves = !!pool.data && pool.data.reserveA > 0n
  const position = useQuery({
    queryKey: ['sinswap', 'position', address, pool.data?.pair, block],
    queryFn: async () => {
      const [lp, lpAllowance] = (await readMany([
        { abi: pairAbi, address: pool.data!.pair, functionName: 'balanceOf', args: [address] },
        {
          abi: pairAbi,
          address: pool.data!.pair,
          functionName: 'allowance',
          args: [address, sinswap!.router.address]
        }
      ])) as bigint[]
      return { lp, lpAllowance }
    },
    enabled: !!address && !!pool.data
  })
  const wallet = useQuery({
    queryKey: ['sinswap', 'liquidityWallet', address, tokenA.address, tokenB.address, block],
    queryFn: async () => ({
      balanceA: await balanceOf(tokenA, address!),
      balanceB: await balanceOf(tokenB, address!),
      allowanceA: isSin(tokenA)
        ? 0n
        : await allowance(tokenA.address, address!, sinswap!.router.address),
      allowanceB: isSin(tokenB)
        ? 0n
        : await allowance(tokenB.address, address!, sinswap!.router.address)
    }),
    enabled: !!address && !samePair
  })

  const amountA = parseAmount(valueA, tokenA.decimals)
  const amountB = parseAmount(valueB, tokenB.decimals)

  /** In an existing pool the second amount follows the pool price. */
  function changeA(text: string): void {
    setValueA(text)
    const parsed = parseAmount(text, tokenA.decimals)
    if (hasReserves && parsed)
      setValueB(toInput((parsed * pool.data!.reserveB) / pool.data!.reserveA, tokenB.decimals))
  }
  function changeB(text: string): void {
    setValueB(text)
    const parsed = parseAmount(text, tokenB.decimals)
    if (hasReserves && parsed)
      setValueA(toInput((parsed * pool.data!.reserveA) / pool.data!.reserveB, tokenA.decimals))
  }

  const lp = position.data?.lp ?? 0n
  const total = pool.data?.totalSupply ?? 0n
  const share = total > 0n ? Number((lp * 1_000_000n) / total) / 1_000_000 : 0
  const ownA = total > 0n ? (pool.data!.reserveA * lp) / total : 0n
  const ownB = total > 0n ? (pool.data!.reserveB * lp) / total : 0n
  const removeLp = (lp * BigInt(percent)) / 100n
  const outA = total > 0n ? (pool.data!.reserveA * removeLp) / total : 0n
  const outB = total > 0n ? (pool.data!.reserveB * removeLp) / total : 0n

  const insufficientA = !!amountA && !!wallet.data && amountA > wallet.data.balanceA
  const insufficientB = !!amountB && !!wallet.data && amountB > wallet.data.balanceB
  const approveA = !isSin(tokenA) && !!amountA && (wallet.data?.allowanceA ?? 0n) < amountA
  const approveB = !isSin(tokenB) && !!amountB && (wallet.data?.allowanceB ?? 0n) < amountB

  function add(): void {
    if (!amountA || !amountB || !address || !sinswap) return
    const { address: router, abi } = sinswap.router
    // a new pool takes the amounts as they are: they set its price
    const minA = hasReserves ? withSlippage(amountA, SLIPPAGE) : amountA
    const minB = hasReserves ? withSlippage(amountB, SLIPPAGE) : amountB
    if (isSin(tokenA))
      tx.write(
        router,
        abi,
        'addLiquidityETH',
        [tokenB.address, amountB, minB, minA, address, deadline()],
        amountA
      )
    else if (isSin(tokenB))
      tx.write(
        router,
        abi,
        'addLiquidityETH',
        [tokenA.address, amountA, minA, minB, address, deadline()],
        amountB
      )
    else
      tx.write(router, abi, 'addLiquidity', [
        tokenA.address,
        tokenB.address,
        amountA,
        amountB,
        minA,
        minB,
        address,
        deadline()
      ])
  }

  function remove(): void {
    if (!removeLp || !address || !sinswap) return
    const { address: router, abi } = sinswap.router
    const minA = withSlippage(outA, SLIPPAGE)
    const minB = withSlippage(outB, SLIPPAGE)
    if (isSin(tokenA))
      tx.write(router, abi, 'removeLiquidityETH', [
        tokenB.address,
        removeLp,
        minB,
        minA,
        address,
        deadline()
      ])
    else if (isSin(tokenB))
      tx.write(router, abi, 'removeLiquidityETH', [
        tokenA.address,
        removeLp,
        minA,
        minB,
        address,
        deadline()
      ])
    else
      tx.write(router, abi, 'removeLiquidity', [
        tokenA.address,
        tokenB.address,
        removeLp,
        minA,
        minB,
        address,
        deadline()
      ])
  }

  const amountRow = (
    token: Token,
    value: string,
    onChange: (text: string) => void,
    balance?: bigint
  ): JSX.Element => (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <input
          className={`${input} font-bold`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          inputMode="decimal"
        />
        <span className="w-20 h-10 flex items-center justify-center rounded-xl bg-card-3 text-white text-sm font-bold">
          {token.symbol}
        </span>
      </div>
      {balance !== undefined && (
        <span className="text-xs text-muted">
          {t('sinswap.balance', { value: format(balance, token.decimals, 4) })}
        </span>
      )}
    </div>
  )

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
      <div className="flex flex-col gap-4 p-6 rounded-2xl bg-card-1 border border-border">
        <div className="flex items-center gap-2">
          <TokenSelect tokens={tokens} value={tokenA} onChange={setTokenA} onAdd={onAddToken} />
          <span className="text-muted">+</span>
          <TokenSelect tokens={tokens} value={tokenB} onChange={setTokenB} onAdd={onAddToken} />
        </div>
        <p className="text-white font-bold">{t('sinswap.addLiquidity')}</p>
        {amountRow(tokenA, valueA, changeA, wallet.data?.balanceA)}
        {amountRow(tokenB, valueB, changeB, wallet.data?.balanceB)}
        {!samePair && pool.isFetched && !hasReserves && (
          <p className="flex gap-2 p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 text-sm text-amber-100">
            <MdWarningAmber size={18} className="text-amber-300 shrink-0" />
            {t('sinswap.firstProvider', { a: tokenA.symbol, b: tokenB.symbol })}
          </p>
        )}
        <p className="text-xs text-muted">{t('sinswap.liquidityHint')}</p>
        {!isConnected ? (
          <button className={primary} onClick={() => connect({ connector: connectors[0] })}>
            {t('header.connectWallet')}
          </button>
        ) : approveA ? (
          <button
            className={primary}
            onClick={() =>
              approval.write(tokenA.address, erc20Abi, 'approve', [
                sinswap!.router.address,
                amountA
              ])
            }
          >
            {t('sinswap.approve', { token: tokenA.symbol })}
          </button>
        ) : approveB ? (
          <button
            className={primary}
            onClick={() =>
              approval.write(tokenB.address, erc20Abi, 'approve', [
                sinswap!.router.address,
                amountB
              ])
            }
          >
            {t('sinswap.approve', { token: tokenB.symbol })}
          </button>
        ) : (
          <button
            className={primary}
            disabled={samePair || !amountA || !amountB || insufficientA || insufficientB}
            onClick={add}
          >
            {insufficientA || insufficientB
              ? t('overview.insufficientBalance')
              : t('sinswap.addLiquidity')}
          </button>
        )}
      </div>

      <div className="flex flex-col gap-4 p-6 rounded-2xl bg-card-1 border border-border">
        <p className="text-white font-bold">
          {t('sinswap.yourPosition', { a: tokenA.symbol, b: tokenB.symbol })}
        </p>
        {!isConnected ? (
          <p className="text-sm text-muted">{t('sinswap.connectToSeePosition')}</p>
        ) : lp === 0n ? (
          <p className="text-sm text-muted">{t('sinswap.noPosition')}</p>
        ) : (
          <>
            <div className="flex flex-col gap-1 text-sm">
              <div className="flex justify-between text-muted">
                <span>{t('sinswap.poolShare')}</span>
                <span className="text-white">
                  {new Intl.NumberFormat(i18n.language, {
                    style: 'percent',
                    maximumFractionDigits: 4
                  }).format(share)}
                </span>
              </div>
              <div className="flex justify-between text-muted">
                <span>{tokenA.symbol}</span>
                <span className="text-white">{format(ownA, tokenA.decimals)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>{tokenB.symbol}</span>
                <span className="text-white">{format(ownB, tokenB.decimals)}</span>
              </div>
            </div>
            <p className="text-white font-semibold text-sm">{t('sinswap.removeLiquidity')}</p>
            <div className="grid grid-cols-4 gap-2">
              {PERCENTS.map((item) => (
                <button
                  key={item}
                  onClick={() => setPercent(item)}
                  className={`h-9 rounded-xl text-sm font-semibold hover:cursor-pointer ${percent === item ? 'bg-green-primary text-white' : 'bg-card-2 border border-border text-gray-300'}`}
                >
                  {item}%
                </button>
              ))}
            </div>
            {percent > 0 && (
              <p className="text-sm text-gray-200">
                {t('sinswap.youWillReceive', {
                  a: `${format(outA, tokenA.decimals)} ${tokenA.symbol}`,
                  b: `${format(outB, tokenB.decimals)} ${tokenB.symbol}`
                })}
              </p>
            )}
            {percent > 0 && (position.data?.lpAllowance ?? 0n) < removeLp ? (
              <button
                className={primary}
                onClick={() =>
                  approval.write(pool.data!.pair, erc20Abi, 'approve', [
                    sinswap!.router.address,
                    removeLp
                  ])
                }
              >
                {t('sinswap.approveLp')}
              </button>
            ) : (
              <button className={primary} disabled={percent === 0} onClick={remove}>
                {t('sinswap.removeLiquidity')}
              </button>
            )}
          </>
        )}
      </div>
      {tx.loading}
      {approval.loading}
    </div>
  )
}

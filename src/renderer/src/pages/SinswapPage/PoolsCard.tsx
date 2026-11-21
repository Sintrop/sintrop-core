import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { useLatestBlock } from '@renderer/explorer/hooks'
import { getAllPools, midPrice } from '@renderer/sinswap/sinswap'
import { Card, Empty, Loading, RpcErrorMessage } from '@renderer/explorer/components/ui'
import { AddressLink } from '@renderer/explorer/components/links'
import { useFormat } from '@renderer/sinswap/hooks'

export function PoolsCard(): JSX.Element {
  const { t, i18n } = useTranslation()
  const format = useFormat()
  const block = useLatestBlock()
  const pools = useQuery({
    queryKey: ['sinswap', 'pools', block],
    queryFn: getAllPools,
    placeholderData: (previous) => previous
  })
  const price = (value: number): string =>
    new Intl.NumberFormat(i18n.language, { maximumSignificantDigits: 6 }).format(value)

  return (
    <Card title={t('sinswap.pools')} action={pools.data?.length}>
      {pools.isLoading ? (
        <Loading rows={3} />
      ) : pools.isError ? (
        <RpcErrorMessage onRetry={() => pools.refetch()} />
      ) : pools.data!.length === 0 ? (
        <Empty>{t('sinswap.noPools')}</Empty>
      ) : (
        <div className="flex flex-col divide-y divide-border">
          {pools.data!.map((pool) => {
            const value = midPrice(pool)
            return (
              <div
                key={pool.pair}
                className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1.4fr)] items-center gap-4 py-3 text-sm"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-white font-bold">
                    {pool.tokenA.symbol} / {pool.tokenB.symbol}
                  </span>
                  <AddressLink address={pool.pair} short />
                </div>
                <div className="flex flex-col text-gray-200">
                  <span>
                    {format(pool.reserveA, pool.tokenA.decimals, 4)} {pool.tokenA.symbol}
                  </span>
                  <span>
                    {format(pool.reserveB, pool.tokenB.decimals, 4)} {pool.tokenB.symbol}
                  </span>
                </div>
                <div className="flex flex-col text-right text-muted">
                  <span>
                    1 {pool.tokenA.symbol} = {price(value)} {pool.tokenB.symbol}
                  </span>
                  <span>
                    1 {pool.tokenB.symbol} = {value > 0 ? price(1 / value) : '—'}{' '}
                    {pool.tokenA.symbol}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}

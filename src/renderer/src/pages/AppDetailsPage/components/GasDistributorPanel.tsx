import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Abi } from 'viem'
import { useAccount, useWaitForTransactionReceipt } from 'wagmi'
import { TransactionLoading } from '@renderer/components/TransactionLoading/TransactionLoading'
import { useLatestBlock } from '@renderer/explorer/hooks'
import { useWriteContract } from '@renderer/hooks/useSintropTransaction'
import {
  gasDistributor,
  GAS_CLAIM_LIMIT,
  getClaimStatus,
  getDistributorInfo
} from '@renderer/services/gasDistributor'
import { parseAmount, useFormat } from '@renderer/sinswap/hooks'
import { openWalletChooser } from '@renderer/wallet/chooserStore'

const button =
  'h-11 px-5 rounded-xl bg-green-primary hover:bg-green-hover text-white text-sm font-semibold hover:cursor-pointer disabled:opacity-40 disabled:cursor-default'
const box = 'flex flex-col gap-3 p-5 rounded-2xl bg-card-1 border border-border'

/** State of the SinGasDistributor, with the gas-free claim for new wallets and donations. */
export function GasDistributorPanel(): JSX.Element {
  const { t } = useTranslation()
  const format = useFormat()
  const queryClient = useQueryClient()
  const { address, isConnected } = useAccount()
  const block = useLatestBlock()
  const [value, setValue] = useState('')
  const [open, setOpen] = useState(false)
  const { writeContract, data: hash, isPending, isError, error } = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash })

  const info = useQuery({
    queryKey: ['gasDistributor', 'info', block],
    queryFn: getDistributorInfo,
    placeholderData: (previous) => previous
  })
  const status = useQuery({
    queryKey: ['gasDistributor', 'status', address, block],
    queryFn: () => getClaimStatus(address!),
    enabled: !!address,
    placeholderData: (previous, query) => (query?.queryKey[2] === address ? previous : undefined)
  })

  const amount = parseAmount(value, 18)
  const drip = info.data ? format(info.data.dripAmount) : '…'

  function send(functionName: 'claim' | 'donate', extra: object): void {
    setOpen(true)
    writeContract({
      address: gasDistributor.address,
      abi: gasDistributor.abi as Abi,
      functionName,
      ...extra
    })
  }

  const connect = (
    <button className={button} onClick={() => openWalletChooser()}>
      {t('header.connectWallet')}
    </button>
  )

  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-4">
        <Stat
          label={t('gasDistributor.held')}
          value={info.data && `${format(info.data.held)} SIN`}
        />
        <Stat
          label={t('gasDistributor.claimsLeft')}
          value={
            info.data && `${format(info.data.claimsLeft, 0)} / ${format(info.data.maxClaims, 0)}`
          }
        />
        <Stat
          label={t('gasDistributor.served')}
          value={info.data && format(info.data.claimsCount, 0)}
        />
      </div>

      {info.isError && <p className="text-sm text-red-300">{t('gasDistributor.unavailable')}</p>}

      <div className="grid grid-cols-2 gap-4">
        <div className={box}>
          <h2 className="text-white font-bold">{t('gasDistributor.claimTitle')}</h2>
          <p className="text-sm text-muted flex-1">
            {t('gasDistributor.claimText', { amount: drip })}
          </p>
          {status.data && status.data !== 'none' && (
            <p className="text-sm text-amber-100">{t(`gasDistributor.refused.${status.data}`)}</p>
          )}
          {isConnected ? (
            <button
              className={button}
              disabled={status.data !== 'none' || isPending}
              onClick={() => send('claim', { gas: GAS_CLAIM_LIMIT, gasPrice: 0n })}
            >
              {t('gasDistributor.claim', { amount: drip })}
            </button>
          ) : (
            connect
          )}
        </div>

        <div className={box}>
          <h2 className="text-white font-bold">{t('gasDistributor.donateTitle')}</h2>
          <p className="text-sm text-muted flex-1">{t('gasDistributor.donateText')}</p>
          {isConnected ? (
            <div className="flex gap-2">
              <input
                className="flex-1 min-w-0 h-11 px-3 rounded-xl bg-card-2 border border-border text-white outline-none placeholder:text-muted focus:border-accent/50"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={t('gasDistributor.amount')}
                inputMode="decimal"
              />
              <button
                className={button}
                disabled={!amount || isPending}
                onClick={() => send('donate', { value: amount })}
              >
                {t('gasDistributor.donate')}
              </button>
            </div>
          ) : (
            connect
          )}
        </div>
      </div>

      {open && (
        <TransactionLoading
          close={() => setOpen(false)}
          ok={() => {
            setOpen(false)
            setValue('')
            queryClient.invalidateQueries({ queryKey: ['gasDistributor'] })
          }}
          isError={isError || receipt.isError}
          isPending={isPending}
          isSuccess={receipt.isSuccess}
          loading={receipt.isLoading}
          errorMessage={error?.message ?? receipt.error?.message ?? ''}
          transactionHash={hash}
        />
      )}
    </section>
  )
}

function Stat({ label, value }: { label: string; value?: string }): JSX.Element {
  return (
    <div className="flex flex-col gap-1 p-5 rounded-2xl bg-card-1 border border-border">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-white text-xl font-bold">{value ?? '…'}</span>
    </div>
  )
}

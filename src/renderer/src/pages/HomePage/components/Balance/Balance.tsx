import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAccount, useBalance } from 'wagmi'
import { FaEyeSlash, FaRegEye } from 'react-icons/fa'
import { MdRefresh } from 'react-icons/md'
import { format, isToday } from 'date-fns'

import ImageCoin from '@renderer/assets/images/icon-chain.png'

export function Balance(): JSX.Element {
  const { t } = useTranslation()
  const [viewBalance, setViewBalance] = useState(false)
  const [lastUpdate, setLastUpdate] = useState(new Date())
  const { address, isConnected } = useAccount()
  const { data, refetch, isFetching } = useBalance({ address })

  const balance = data ? parseFloat(data.formatted) : 0

  async function handleRefreshBalance(): Promise<void> {
    await refetch()
    setLastUpdate(new Date())
  }

  return (
    <div className="flex flex-col p-6 rounded-2xl bg-card-1 border border-border">
      <p className="text-muted text-sm">{t('overview.balance')}</p>

      {isConnected ? (
        <>
          <div className="flex items-center gap-3 mt-5">
            <img src={ImageCoin} className="w-10 h-10 object-contain" />
            <p className="font-bold text-white text-3xl">
              {viewBalance
                ? Intl.NumberFormat('pt-BR', { maximumFractionDigits: 5 }).format(balance)
                : '••••••'}
            </p>
            <p className="text-muted font-semibold mt-2">SIN</p>

            <button
              onClick={() => setViewBalance((value) => !value)}
              className="ml-2 text-gray-300 hover:text-white hover:cursor-pointer"
            >
              {viewBalance ? <FaRegEye size={20} /> : <FaEyeSlash size={20} />}
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 mt-auto pt-6 text-xs text-muted">
            {t('overview.lastUpdate')}:{' '}
            {isToday(lastUpdate) ? t('today') : format(lastUpdate, 'dd/MM/yyyy')}{' '}
            {format(lastUpdate, 'HH:mm')}
            <button
              className="text-gray-300 hover:text-white hover:cursor-pointer disabled:cursor-default"
              onClick={handleRefreshBalance}
              disabled={isFetching}
            >
              <MdRefresh size={20} className={isFetching ? 'animate-spin' : ''} />
            </button>
          </div>
        </>
      ) : (
        <p className="text-white mt-5">{t('overview.connectToSeeBalance')}</p>
      )}
    </div>
  )
}

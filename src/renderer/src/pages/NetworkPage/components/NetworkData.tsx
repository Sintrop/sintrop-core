import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { sintrop } from '@renderer/chains/sintrop'

export function NetworkData(): JSX.Element {
  return (
    <div className="flex gap-5">
      <CardData
        title={sintrop.name}
        chainId={sintrop.id}
        rpc={sintrop.rpcUrls.default.http[0]}
        explorer={sintrop.blockExplorers.default.url}
      />
    </div>
  )
}

interface CardDataProps {
  title: string
  chainId: number
  rpc: string
  explorer: string
}
function CardData({ title, chainId, rpc, explorer }: CardDataProps): JSX.Element {
  const { t } = useTranslation()

  return (
    <div className="flex flex-col p-3 rounded-2xl bg-card-2 border border-gray-400 w-[400px]">
      <p className="text-white font-bold text-lg">{title}</p>

      <div className="mt-3 mb-1 flex items-center gap-1">
        <p className="text-white font-semibold">{t('network.chainId')}:</p>
        <p className="text-white">{chainId}</p>
      </div>
      <div className="mb-1 flex items-center gap-1">
        <p className="text-white font-semibold">RPC Url:</p>
        <p className="text-white">{rpc}</p>
      </div>
      <div className="mb-1 flex items-center gap-1">
        <p className="text-white font-semibold">{t('network.blockExplorer')}:</p>
        <p className="text-white">{explorer}</p>
      </div>
    </div>
  )
}

import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { formatGwei } from 'viem'
import { useBlockNumber, useGasPrice } from 'wagmi'

export function NetworkStatus(): JSX.Element {
  const { t, i18n } = useTranslation()
  // The only block watcher of the app; the other screens read the same cached query.
  const { data: blockNumber, isError } = useBlockNumber({ watch: true })
  const { data: gasPrice } = useGasPrice()

  return (
    <div className="flex items-center gap-5 text-sm whitespace-nowrap">
      <div className="flex items-center gap-2">
        <span className={`w-2 h-2 rounded-full ${isError ? 'bg-red-500' : 'bg-accent'}`} />
        <span className="text-white font-semibold">Sintrop Mainnet</span>
      </div>

      <div className="hidden lg:flex items-center gap-1 text-muted">
        {t('network.currentBlock')}:
        <span className="text-white font-semibold">
          {blockNumber ? Intl.NumberFormat('pt-BR').format(blockNumber) : '-'}
        </span>
      </div>

      <div className="hidden xl:flex items-center gap-1 text-muted">
        {t('network.gasPrice')}:
        <span className="text-white font-semibold">
          {gasPrice
            ? `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(Number(formatGwei(gasPrice)))} GWEI`
            : '-'}
        </span>
      </div>
    </div>
  )
}

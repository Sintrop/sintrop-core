import { JSX, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatGwei } from 'viem'
import { useBlockNumber, useGasPrice } from 'wagmi'
import { sintrop } from '@renderer/chains/sintrop'

export function NetworkData(): JSX.Element {
  const { t } = useTranslation()
  const { data: blockNumber } = useBlockNumber()
  const { data: gasPrice } = useGasPrice()
  const explorer = sintrop.blockExplorers.default.url

  return (
    <div className="flex flex-col p-6 rounded-2xl bg-card-1 border border-border max-w-[640px]">
      <p className="text-white font-bold text-lg mb-4">{sintrop.name}</p>

      <Row label={t('network.chainId')}>{sintrop.id}</Row>
      <Row label="RPC">{sintrop.rpcUrls.default.http[0]}</Row>
      <Row label={t('network.blockExplorer')}>
        <a href={explorer} target="_blank" rel="noreferrer" className="text-accent hover:underline">
          {explorer}
        </a>
      </Row>
      <Row label={t('network.currency')}>{sintrop.nativeCurrency.symbol}</Row>
      <Row label={t('network.currentBlock')}>
        {blockNumber ? Intl.NumberFormat('pt-BR').format(blockNumber) : '-'}
      </Row>
      <Row label={t('network.gasPrice')}>
        {gasPrice ? `${Number(formatGwei(gasPrice))} GWEI` : '-'}
      </Row>
    </div>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="flex items-center justify-between py-3 border-b border-border last:border-0 text-sm">
      <p className="text-muted">{label}</p>
      <div className="text-white font-semibold">{children}</div>
    </div>
  )
}

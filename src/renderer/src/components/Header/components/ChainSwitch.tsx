import { JSX } from 'react'
import ImageCoin from '@renderer/assets/images/icon-chain.png'

export function ChainSwitch(): JSX.Element {
  return (
    <div className="w-[220px] px-4 h-10 rounded-2xl bg-card-1 flex items-center gap-2">
      <img src={ImageCoin} className="w-8 h-8 object-contain" />
      <p className="text-white font-semibold text-sm">Sintrop Mainnet</p>
    </div>
  )
}

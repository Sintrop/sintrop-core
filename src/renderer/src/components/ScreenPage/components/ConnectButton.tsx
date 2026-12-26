import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { useAccount, useDisconnect } from 'wagmi'
import { Jazzicon } from '@ukstv/jazzicon-react'
import { MdLogout } from 'react-icons/md'
import { openWalletChooser } from '@renderer/wallet/chooserStore'

export function ConnectButton(): JSX.Element {
  const { t } = useTranslation()
  const { address, status, isConnecting, isReconnecting } = useAccount()
  const { disconnect } = useDisconnect()

  if (status === 'connected' && address) {
    return (
      <div className="flex items-center gap-2 h-10 pl-2 pr-1 rounded-xl bg-card-1 border border-border">
        <Jazzicon address={address} className="w-7 h-7" />
        <p className="text-white text-sm font-semibold">
          {address.slice(0, 6)}...{address.slice(-4)}
        </p>
        <button
          onClick={() => disconnect()}
          title={t('header.disconnect')}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-300 hover:text-white hover:bg-card-2 hover:cursor-pointer"
        >
          <MdLogout size={16} />
        </button>
      </div>
    )
  }

  return (
    <button
      className="px-4 h-10 whitespace-nowrap rounded-xl bg-green-primary hover:bg-green-hover text-white text-sm font-semibold hover:cursor-pointer disabled:opacity-50 disabled:cursor-default"
      onClick={() => openWalletChooser()}
      disabled={isConnecting || isReconnecting}
    >
      {isConnecting || isReconnecting ? t('header.connecting') : t('header.connectWallet')}
    </button>
  )
}

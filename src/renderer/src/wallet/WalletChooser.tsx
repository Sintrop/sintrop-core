import { JSX, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useConnect } from 'wagmi'
import { MdClose } from 'react-icons/md'
import {
  isHardwareWalletError,
  listAccounts,
  verifyAccountOnDevice,
  type HardwareAccount,
  type HardwareDeviceChoice
} from '@sintrop/hardware-wallet'

import { createSigner } from './hardwareSigners'
import { closeWalletChooser, setPendingChoice, useChooserState } from './chooserStore'

const PAGE = 5

function errorKey(error: unknown): string {
  if (isHardwareWalletError(error)) return `wallet.errors.${error.code}`
  return 'wallet.errors.TRANSPORT_ERROR'
}

/** Picks the wallet (MetaMask, OneKey by USB or Bluetooth) and, for a device, the account. */
export function WalletChooser(): JSX.Element | null {
  const state = useChooserState()
  if (state.step === 'closed') return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-card-1 border border-border p-6 rounded-2xl shadow-2xl w-[480px] max-w-[90vw] max-h-[85vh] overflow-y-auto relative">
        <button
          className="absolute top-3 right-3 hover:cursor-pointer"
          onClick={closeWalletChooser}
        >
          <MdClose size={24} color="white" />
        </button>
        {state.step === 'choose' ? (
          <ChooseWallet />
        ) : (
          <ChooseAccount choice={state.choice} onPick={state.resolve} />
        )}
      </div>
    </div>
  )
}

function Option({
  title,
  hint,
  onClick
}: {
  title: string
  hint: string
  onClick: () => void
}): JSX.Element {
  return (
    <button
      className="w-full text-left p-4 rounded-xl bg-card-2 border border-border hover:border-green-primary hover:cursor-pointer"
      onClick={onClick}
    >
      <p className="text-white font-semibold">{title}</p>
      <p className="text-gray-300 text-sm mt-1">{hint}</p>
    </button>
  )
}

function ChooseWallet(): JSX.Element {
  const { t } = useTranslation()
  const { connect, connectors } = useConnect()
  const metaMask = connectors.find((c) => c.id !== 'sintropHardwareWallet')
  const hardware = connectors.find((c) => c.id === 'sintropHardwareWallet')

  function pickHardware(choice: HardwareDeviceChoice): void {
    if (!hardware) return
    setPendingChoice(choice)
    connect({ connector: hardware })
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-white text-xl font-bold">{t('wallet.choose.title')}</p>
      {metaMask && (
        <Option
          title="MetaMask"
          hint={t('wallet.choose.metamaskHint')}
          onClick={() => {
            closeWalletChooser()
            connect({ connector: metaMask })
          }}
        />
      )}
      <Option
        title={t('wallet.choose.onekeyUsb')}
        hint={t('wallet.choose.onekeyUsbHint')}
        onClick={() => pickHardware({ vendor: 'onekey', transport: 'usb' })}
      />
      <Option
        title={t('wallet.choose.onekeyBluetooth')}
        hint={t('wallet.choose.onekeyBluetoothHint')}
        onClick={() => pickHardware({ vendor: 'onekey', transport: 'bluetooth' })}
      />
    </div>
  )
}

function ChooseAccount({
  choice,
  onPick
}: {
  choice: HardwareDeviceChoice
  onPick: (session: {
    vendor: HardwareDeviceChoice['vendor']
    transport?: 'usb' | 'bluetooth'
    account: HardwareAccount
  }) => void
}): JSX.Element {
  const { t } = useTranslation()
  const [accounts, setAccounts] = useState<HardwareAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [checking, setChecking] = useState<HardwareAccount>()
  const [error, setError] = useState<string>()

  async function loadMore(start: number): Promise<void> {
    setLoading(true)
    setError(undefined)
    try {
      const next = await listAccounts(createSigner(choice), start, PAGE)
      setAccounts((current) => [...current, ...next])
    } catch (failure) {
      setError(errorKey(failure))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMore(0)
    // Loads the first page once, when the step opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function pick(account: HardwareAccount): Promise<void> {
    setChecking(account)
    setError(undefined)
    try {
      // The device shows the address, so the person checks on its own screen which account the app uses.
      await verifyAccountOnDevice(createSigner(choice), account)
      onPick({ ...choice, account })
    } catch (failure) {
      setError(errorKey(failure))
    } finally {
      setChecking(undefined)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-white text-xl font-bold">{t('wallet.accounts.title')}</p>
      <p className="text-gray-300 text-sm">
        {checking
          ? t('wallet.accounts.confirmOnDevice', { address: checking.address })
          : t('wallet.accounts.text')}
      </p>
      {accounts.map((account) => (
        <button
          key={account.path}
          disabled={!!checking}
          className="w-full text-left p-3 rounded-xl bg-card-2 border border-border hover:border-green-primary hover:cursor-pointer disabled:opacity-50"
          onClick={() => pick(account)}
        >
          <p className="text-gray-300 text-xs">
            {t('wallet.accounts.account', { n: account.index + 1 })}
          </p>
          <p className="text-white text-sm font-mono break-all">{account.address}</p>
        </button>
      ))}
      {loading && <p className="text-gray-300 text-sm">{t('wallet.accounts.loading')}</p>}
      {error && <p className="text-red-400 text-sm">{t(error)}</p>}
      {!loading && (
        <button
          className="h-10 rounded-xl border border-border text-white text-sm hover:cursor-pointer disabled:opacity-50"
          disabled={!!checking}
          onClick={() => loadMore(accounts.length)}
        >
          {accounts.length === 0 ? t('wallet.accounts.retry') : t('wallet.accounts.more')}
        </button>
      )}
    </div>
  )
}

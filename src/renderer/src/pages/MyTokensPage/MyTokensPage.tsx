import { FormEvent, JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Abi, formatUnits, isAddress, parseUnits } from 'viem'
import {
  useAccount,
  useBalance,
  useConnect,
  useReadContract,
  useWaitForTransactionReceipt
} from 'wagmi'
import { FaEyeSlash, FaRegEye } from 'react-icons/fa'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { TransactionLoading } from '@renderer/components/TransactionLoading/TransactionLoading'
import { useSendTransaction, useWriteContract } from '@renderer/hooks/useSintropTransaction'
import { getAddressTransfers, rcToken } from '@renderer/explorer/lib/protocol'
import { Card, CopyRow, Empty, Loading, RpcErrorMessage } from '@renderer/explorer/components/ui'
import { TransferTable } from '@renderer/explorer/components/tables'
import ImageSIN from '@renderer/assets/images/icon-chain.png'

type Token = 'SIN' | 'RC'

function SendForm({ sin, rc }: { sin: bigint; rc: bigint }): JSX.Element {
  const { t } = useTranslation()
  const [token, setToken] = useState<Token>('SIN')
  const [to, setTo] = useState('')
  const [value, setValue] = useState('')
  const [showTx, setShowTx] = useState(false)
  const native = useSendTransaction()
  const contract = useWriteContract()
  const current = token === 'SIN' ? native : contract
  const receipt = useWaitForTransactionReceipt({ hash: current.data })

  let amount: bigint | undefined
  try {
    amount = value.trim() ? parseUnits(value.trim().replace(',', '.'), 18) : undefined
  } catch {
    amount = undefined
  }
  const balance = token === 'SIN' ? sin : rc
  const invalidAddress = to.trim() !== '' && !isAddress(to.trim())
  const invalidAmount = value.trim() !== '' && (amount === undefined || amount <= 0n)
  const insufficient = amount !== undefined && amount > balance

  function submit(e: FormEvent<HTMLFormElement>): void {
    e.preventDefault()
    if (!amount) return
    setShowTx(true)
    const recipient = to.trim() as `0x${string}`
    if (token === 'SIN') native.sendTransaction({ to: recipient, value: amount })
    else if (rcToken)
      contract.writeContract({
        address: rcToken.address,
        abi: rcToken.abi as Abi,
        functionName: 'transfer',
        args: [recipient, amount]
      })
  }

  const errorMessage = current.error?.message ?? receipt.error?.message ?? ''

  return (
    <Card title={t('myTokens.send')}>
      <form className="flex flex-col gap-3 py-3" onSubmit={submit}>
        <div className="flex p-1 rounded-xl bg-bg border border-border w-fit">
          {(['SIN', 'RC'] as Token[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setToken(item)}
              className={`px-5 h-8 rounded-lg text-sm font-bold hover:cursor-pointer ${token === item ? 'bg-card-3 text-white' : 'text-muted'}`}
            >
              {item}
            </button>
          ))}
        </div>
        <input
          className="h-10 rounded-xl px-4 bg-card-2 border border-border text-white placeholder:text-muted outline-none focus:border-accent/50"
          placeholder={t('overview.to')}
          value={to}
          onChange={(e) => setTo(e.target.value)}
          spellCheck={false}
          required
        />
        <input
          className="h-10 rounded-xl px-4 bg-card-2 border border-border text-white placeholder:text-muted outline-none focus:border-accent/50"
          placeholder={`${t('overview.value')} (${token})`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          inputMode="decimal"
          required
        />
        {invalidAddress && <p className="text-red-300 text-sm">{t('overview.invalidAddress')}</p>}
        {invalidAmount && <p className="text-red-300 text-sm">{t('myTokens.invalidAmount')}</p>}
        {insufficient && (
          <p className="text-red-300 text-sm">{t('overview.insufficientBalance')}</p>
        )}
        <button
          type="submit"
          disabled={!to.trim() || !amount || invalidAddress || invalidAmount || insufficient}
          className="h-10 rounded-xl bg-green-primary hover:bg-green-hover text-white font-semibold hover:cursor-pointer disabled:opacity-40 disabled:cursor-default"
        >
          {t('myTokens.sendToken', { token })}
        </button>
      </form>

      {showTx && (
        <TransactionLoading
          close={() => setShowTx(false)}
          ok={() => {
            setShowTx(false)
            setTo('')
            setValue('')
          }}
          isError={!!current.error || receipt.isError}
          errorMessage={errorMessage}
          isPending={current.isPending}
          isSuccess={receipt.isSuccess}
          loading={receipt.isLoading}
          transactionHash={current.data}
        />
      )}
    </Card>
  )
}

export function MyTokensPage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const { address, isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const [visible, setVisible] = useState(true)
  const { data: sin } = useBalance({ address })
  const { data: rc } = useReadContract({
    address: rcToken?.address as `0x${string}`,
    abi: rcToken?.abi,
    functionName: 'balanceOf',
    args: [address],
    query: { enabled: !!address && !!rcToken }
  })
  const transfers = useQuery({
    queryKey: ['explorer', 'rcTransfers', address],
    queryFn: () => getAddressTransfers(address!),
    enabled: !!address
  })
  const format = (wei: bigint | undefined): string =>
    visible
      ? Intl.NumberFormat(i18n.language, { maximumFractionDigits: 5 }).format(
          Number(formatUnits(wei ?? 0n, 18))
        )
      : '••••••'

  if (!isConnected || !address) {
    return (
      <ScreenPage pageTitle={t('myTokens.title')}>
        <div className="flex flex-col items-center gap-4 p-10 rounded-2xl bg-card-1 border border-border text-center">
          <p className="text-gray-200">{t('myTokens.connectToSee')}</p>
          <button
            className="h-10 px-5 rounded-xl bg-green-primary hover:bg-green-hover text-white font-semibold hover:cursor-pointer"
            onClick={() => connect({ connector: connectors[0] })}
          >
            {t('header.connectWallet')}
          </button>
        </div>
      </ScreenPage>
    )
  }

  return (
    <ScreenPage pageTitle={t('myTokens.title')}>
      <section className="flex flex-col gap-4 p-6 rounded-2xl bg-card-1 border border-border">
        <div className="flex items-center justify-between">
          <p className="text-muted text-sm">{t('overview.balance')}</p>
          <button
            className="flex items-center gap-2 text-sm text-gray-300 hover:text-white hover:cursor-pointer"
            onClick={() => setVisible((v) => !v)}
          >
            {visible ? <FaEyeSlash /> : <FaRegEye />}
            {visible ? t('myTokens.hide') : t('myTokens.show')}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-card-2">
            <img src={ImageSIN} className="w-10 h-10 object-contain" />
            <div>
              <p className="text-white text-2xl font-bold">{format(sin?.value)}</p>
              <p className="text-muted text-xs">SIN · {t('myTokens.sinHint')}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-4 rounded-xl bg-card-2">
            <span className="w-10 h-10 rounded-full bg-accent/15 text-accent font-bold flex items-center justify-center">
              RC
            </span>
            <div>
              <p className="text-white text-2xl font-bold">{format(rc as bigint | undefined)}</p>
              <p className="text-muted text-xs">RC · {t('myTokens.rcHint')}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <SendForm sin={sin?.value ?? 0n} rc={(rc as bigint | undefined) ?? 0n} />
        <Card title={t('myTokens.receive')}>
          <div className="flex flex-col gap-3 py-3">
            <p className="text-sm text-gray-200">{t('myTokens.receiveHint')}</p>
            <CopyRow value={address} mono />
          </div>
        </Card>
      </div>

      <Card title={t('myTokens.rcHistory')} action={transfers.data?.length}>
        {transfers.isLoading ? (
          <Loading rows={4} />
        ) : transfers.isError ? (
          <RpcErrorMessage onRetry={() => transfers.refetch()} />
        ) : transfers.data!.length === 0 ? (
          <Empty>{t('myTokens.noRcTransfers')}</Empty>
        ) : (
          <TransferTable transfers={transfers.data!.slice(0, 50)} perspective={address} />
        )}
      </Card>
    </ScreenPage>
  )
}

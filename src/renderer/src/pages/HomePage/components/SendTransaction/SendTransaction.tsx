import { FormEvent, JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isAddress, parseEther } from 'viem'
import { useAccount, useBalance, useSendTransaction, useWaitForTransactionReceipt } from 'wagmi'
import { TransactionLoading } from '@renderer/components/TransactionLoading/TransactionLoading'
import { useEnsureChain } from '@renderer/hooks/useChainSwitch'

export function SendTransaction(): JSX.Element {
  const { t } = useTranslation()
  const [to, setTo] = useState('')
  const [value, setValue] = useState('')
  const [displayLoadingTx, setDisplayLoadingTx] = useState(false)

  const { address, isConnected } = useAccount()
  const { data } = useBalance({ address })
  const { ensureChain } = useEnsureChain()
  const { data: hash, sendTransaction, isPending, isError, error } = useSendTransaction()
  const {
    isLoading,
    isSuccess,
    isError: isErrorTx,
    error: errorTx
  } = useWaitForTransactionReceipt({ hash })
  const errorMessage = error ? error.message : errorTx ? errorTx.message : ''

  const balance = data ? parseFloat(data.formatted) : 0
  const insufficientBalance = parseFloat(value) > balance
  const invalidAddress = to.trim() !== '' && !isAddress(to.trim())

  async function handleSendTransaction(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()

    setDisplayLoadingTx(true)

    if (!(await ensureChain())) {
      setDisplayLoadingTx(false)
      return
    }

    sendTransaction({ to: to.trim() as `0x${string}`, value: parseEther(value) })
  }

  function transactionSuccess(): void {
    setDisplayLoadingTx(false)
    setTo('')
    setValue('')
  }

  return (
    <div className="flex flex-col p-6 rounded-2xl bg-card-1 border border-border">
      <p className="text-muted text-sm">{t('overview.sendTransaction')}</p>

      <form className="flex flex-col gap-3 mt-4" onSubmit={handleSendTransaction}>
        <input
          className="w-full h-10 rounded-xl px-4 bg-card-2 border border-border text-white placeholder:text-muted outline-none focus:border-accent/50"
          placeholder={t('overview.to')}
          value={to}
          onChange={(e) => setTo(e.target.value)}
          required
        />

        <input
          className="w-full h-10 rounded-xl px-4 bg-card-2 border border-border text-white placeholder:text-muted outline-none focus:border-accent/50"
          placeholder={`${t('overview.value')} (SIN)`}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          type="number"
          min="0"
          step="any"
          required
        />

        {invalidAddress && <p className="text-red-400 text-sm">{t('overview.invalidAddress')}</p>}
        {insufficientBalance && (
          <p className="text-red-400 text-sm">{t('overview.insufficientBalance')}</p>
        )}

        <button
          className="w-full h-10 rounded-xl bg-green-primary hover:bg-green-hover font-semibold text-white hover:cursor-pointer disabled:opacity-40 disabled:cursor-default"
          type="submit"
          disabled={
            !isConnected || insufficientBalance || invalidAddress || !to.trim() || !value.trim()
          }
        >
          {isConnected ? t('overview.send') : t('overview.connectToSend')}
        </button>
      </form>

      {displayLoadingTx && (
        <TransactionLoading
          close={() => setDisplayLoadingTx(false)}
          ok={transactionSuccess}
          isError={isError || isErrorTx}
          errorMessage={errorMessage}
          isPending={isPending}
          isSuccess={isSuccess}
          loading={isLoading}
          transactionHash={hash}
        />
      )}
    </div>
  )
}

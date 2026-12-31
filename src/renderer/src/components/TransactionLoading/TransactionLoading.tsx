import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { FaRegCopy } from 'react-icons/fa6'
import { MdClose } from 'react-icons/md'
import { useNonceGap } from '@renderer/hooks/useNonceGap'

interface Props {
  /** which transaction this is, when an action needs more than one */
  step?: string
  transactionHash?: `0x${string}`
  loading: boolean
  isPending: boolean
  isError: boolean
  isSuccess: boolean
  errorMessage?: string
  ok: () => void
  close: () => void
}

export function TransactionLoading({
  step,
  transactionHash,
  loading,
  isPending,
  isError,
  isSuccess,
  ok,
  close,
  errorMessage
}: Props): JSX.Element {
  const { t } = useTranslation()
  const nonceGap = useNonceGap(transactionHash, loading)

  function handleCopyHash(): void {
    navigator.clipboard.writeText(transactionHash as string)
    alert(t('txLoading.copiedToClipboard'))
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/50 z-20">
      <div className="bg-card-1 border border-border p-6 rounded-2xl shadow-2xl min-w-96 max-w-[560px] relative overflow-y-auto max-h-[600px]">
        <button className="absolute top-3 right-3 hover:cursor-pointer" onClick={close}>
          <MdClose size={25} color="white" />
        </button>

        <div className="flex flex-col">
          {step && <p className="text-white font-semibold text-sm pr-8">{step}</p>}

          {isPending && (
            <div className="w-full h-20 flex flex-col items-center justify-center">
              <p className="text-white">{t('txLoading.confirmInYourWallet')}...</p>
            </div>
          )}

          {loading && (
            <div className="flex flex-col gap-5 w-full items-center pt-5">
              <div className="w-12 h-12 rounded-full border-4 border-accent border-t-transparent animate-spin" />
              <p className="text-white">{t('txLoading.processingTransaction')}...</p>
            </div>
          )}

          {nonceGap && (
            <div className="mt-5 p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 flex flex-col gap-2">
              <p className="text-amber-300 text-sm font-semibold">{t('txLoading.nonceGapTitle')}</p>
              <p className="text-gray-200 text-sm">
                {t('txLoading.nonceGapText', { ...nonceGap })}
              </p>
              <p className="text-gray-200 text-sm">{t('txLoading.nonceGapFix')}</p>
              <p className="text-gray-200 text-sm">{t('txLoading.nonceGapQueue')}</p>
            </div>
          )}

          {isSuccess && (
            <div className="flex flex-col items-center">
              <p className="text-accent font-semibold">
                {t('txLoading.transactionCompletedSuccessfully')}
              </p>
            </div>
          )}

          {transactionHash && (
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-3">
                <p className="text-white text-ellipsis truncate text-sm mt-5 max-w-84">
                  {transactionHash}
                </p>

                <button className="hover:cursor-pointer ml-5" onClick={handleCopyHash}>
                  <FaRegCopy size={25} color="white" />
                </button>
              </div>
              <p className="text-gray-400 text-xs">{t('txLoading.transactionHash')}</p>
            </div>
          )}

          {isSuccess && (
            <div className="flex flex-col items-center mt-5">
              <button
                className="text-white px-10 h-10 rounded-xl bg-green-primary hover:bg-green-hover font-semibold hover:cursor-pointer"
                onClick={ok}
              >
                {t('txLoading.continue')}
              </button>
            </div>
          )}

          {isError && (
            <div className="flex flex-col items-center">
              <p className="text-red-500">{t('txLoading.errorOnExecuteTransaction')}!</p>

              <p className="text-gray-200 text-sm mt-5 text-start break-words">{errorMessage}</p>
              <button
                className="text-white px-10 h-10 rounded-xl bg-green-primary hover:bg-green-hover font-semibold hover:cursor-pointer mt-5"
                onClick={close}
              >
                {t('txLoading.close')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

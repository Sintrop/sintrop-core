import { useState, useEffect, JSX } from 'react'
import { ContractListProps, InputMethodAbiProps, MethodAbiProps } from '@renderer/types/contract'
import { useTranslation } from 'react-i18next'
import { ReadMethodContract } from './ReadMethodContract'
import { HasArgsToCall } from './HasArgsToCall'
import { WriteMethodContract } from './WriteMethodContract'
import { parseAmount } from '@renderer/sinswap/hooks'

interface Props {
  method: MethodAbiProps
  contract: ContractListProps
}

export function MethodContent({ method, contract }: Props): JSX.Element {
  const { t } = useTranslation()
  const [methodType, setMethodType] = useState<'view' | 'function'>('view')
  const [hasArgsToCall, setHasArgsToCall] = useState(false)
  const [argsToCall, setArgsToCall] = useState<InputMethodAbiProps[]>([])
  const [showReadContract, setShowReadContract] = useState(false)
  const [showWriteContract, setShowWriteContract] = useState(false)
  const [inputArgs, setInputArgs] = useState<string[]>([])
  const [value, setValue] = useState('')
  const payable = method.stateMutability === 'payable'
  const amount = payable ? parseAmount(value, 18) : undefined

  useEffect(() => {
    setDataMethod()
  }, [])

  function setDataMethod(): void {
    setMethodType(['view', 'pure'].includes(method?.stateMutability) ? 'view' : 'function')
    setHasArgsToCall(method.inputs.length > 0 ? true : false)
    setArgsToCall(method.inputs)
  }

  function handleSetInputArgsToCall(args: string[]): void {
    setShowReadContract(false)
    setShowWriteContract(false)
    setInputArgs(args)
  }

  function handleReadContract(): void {
    setShowReadContract(false)
    setTimeout(() => setShowReadContract(true), 100)
  }

  function handleWriteContract(): void {
    setShowWriteContract(false)
    setTimeout(() => setShowWriteContract(true), 100)
  }

  if (methodType === 'view') {
    return (
      <div className="flex flex-col mt-2 pt-3 border-t border-border">
        {method.comments && (
          <>
            {method.comments.length > 0 && (
              <>
                {method.comments.map((comment, index) => (
                  <p key={index} className="text-gray-300 text-sm">
                    {comment}
                  </p>
                ))}
              </>
            )}
          </>
        )}
        {hasArgsToCall && (
          <HasArgsToCall args={argsToCall} setInputArgsToCall={handleSetInputArgsToCall} />
        )}

        {showReadContract && (
          <ReadMethodContract args={inputArgs} contract={contract} method={method} />
        )}
        <button
          className="w-fit px-4 h-8 rounded-lg bg-green-primary hover:bg-green-hover text-white text-sm font-semibold mt-3 hover:cursor-pointer"
          onClick={handleReadContract}
        >
          {t('getInfo')}
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col mt-2 pt-3 border-t border-border">
      {method.comments && (
        <>
          {method.comments.length > 0 && (
            <>
              {method.comments.map((comment, index) => (
                <p key={index} className="text-gray-300 text-sm">
                  {comment}
                </p>
              ))}
            </>
          )}
        </>
      )}
      {hasArgsToCall && <HasArgsToCall args={argsToCall} setInputArgsToCall={setInputArgs} />}

      {payable && (
        <label className="flex flex-col gap-1 text-white text-sm">
          {t('appDetails.valueToSend')}
          <input
            value={value}
            onChange={(e) => {
              setShowWriteContract(false)
              setValue(e.target.value)
            }}
            placeholder="0"
            inputMode="decimal"
            className="w-full rounded-lg px-3 bg-card-3 text-white h-10"
          />
        </label>
      )}

      {showWriteContract && (
        <WriteMethodContract args={inputArgs} contract={contract} method={method} value={amount} />
      )}

      <button
        className="w-fit px-4 h-8 rounded-lg bg-green-primary hover:bg-green-hover text-white text-sm font-semibold mt-3 hover:cursor-pointer disabled:opacity-40 disabled:cursor-default"
        disabled={value.trim() !== '' && !amount}
        onClick={handleWriteContract}
      >
        {t('write')}
      </button>
    </div>
  )
}

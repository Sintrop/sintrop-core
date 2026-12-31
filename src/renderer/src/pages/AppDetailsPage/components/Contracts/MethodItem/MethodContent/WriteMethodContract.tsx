import { JSX, useEffect, useState } from 'react'
import { ContractListProps, MethodAbiProps } from '@renderer/types/contract'
import { useWaitForTransactionReceipt } from 'wagmi'
import { TransactionLoading } from '@renderer/components/TransactionLoading/TransactionLoading'
import { useWriteContract } from '@renderer/hooks/useSintropTransaction'

interface Props {
  method: MethodAbiProps
  contract: ContractListProps
  args: string[]
  value?: bigint
}

export function WriteMethodContract({ contract, method, args, value }: Props): JSX.Element {
  const { writeContract, data: hash, isError, isPending, error } = useWriteContract()
  const {
    isLoading,
    isSuccess,
    isError: isErrorTx,
    error: errorTx
  } = useWaitForTransactionReceipt({ hash })
  const errorMessage = error ? error.message : errorTx ? errorTx.message : ''
  const [displayLoadingTx, setDisplayLoadingTx] = useState(false)

  useEffect(() => {
    setDisplayLoadingTx(true)

    writeContract({
      address: contract.address,
      abi: contract?.abi,
      functionName: method.name,
      args,
      value
    })
  }, [])

  function transactionSuccess(): void {
    setDisplayLoadingTx(false)
  }

  return (
    <div className="flex flex-col">
      {displayLoadingTx && (
        <TransactionLoading
          close={() => setDisplayLoadingTx(false)}
          ok={transactionSuccess}
          isError={isError || isErrorTx}
          isPending={isPending}
          isSuccess={isSuccess}
          loading={isLoading}
          transactionHash={hash}
          errorMessage={errorMessage}
        />
      )}
    </div>
  )
}

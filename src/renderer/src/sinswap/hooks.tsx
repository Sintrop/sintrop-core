import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { Abi, formatUnits, parseUnits } from 'viem'
import { useWaitForTransactionReceipt } from 'wagmi'
import { TransactionLoading } from '@renderer/components/TransactionLoading/TransactionLoading'
import { useWriteContract } from '@renderer/hooks/useSintropTransaction'

/** Parses a typed amount ("1,5" or "1.5") into base units; undefined when invalid or zero. */
export function parseAmount(value: string, decimals: number): bigint | undefined {
  try {
    const amount = value.trim() ? parseUnits(value.trim().replace(',', '.'), decimals) : undefined
    return amount && amount > 0n ? amount : undefined
  } catch {
    return undefined
  }
}

export function useFormat(): (value: bigint, decimals?: number, digits?: number) => string {
  const { i18n } = useTranslation()
  return (value, decimals = 18, digits = 6) =>
    new Intl.NumberFormat(i18n.language, { maximumFractionDigits: digits }).format(
      Number(formatUnits(value, decimals))
    )
}

/** Plain decimal text (with a dot) for an amount, to fill an input. */
export const toInput = (value: bigint, decimals: number): string => {
  const text = formatUnits(value, decimals)
  const [whole, fraction = ''] = text.split('.')
  return fraction ? `${whole}.${fraction.slice(0, 8).replace(/0+$/, '')}`.replace(/\.$/, '') : whole
}

/** Sends one contract transaction and shows its progress; everything of Sinswap is read again when it is mined. */
export function useTx(onDone?: () => void): {
  write: (address: string, abi: Abi, functionName: string, args: unknown[], value?: bigint) => void
  loading: JSX.Element | null
} {
  const queryClient = useQueryClient()
  const { writeContract, data: hash, isPending, isError, error } = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash })
  const [open, setOpen] = useState(false)

  function write(
    address: string,
    abi: Abi,
    functionName: string,
    args: unknown[],
    value?: bigint
  ): void {
    setOpen(true)
    writeContract({ address, abi, functionName, args, value })
  }

  const loading = open ? (
    <TransactionLoading
      close={() => setOpen(false)}
      ok={() => {
        setOpen(false)
        queryClient.invalidateQueries({ queryKey: ['sinswap'] })
        onDone?.()
      }}
      isError={isError || receipt.isError}
      isPending={isPending}
      isSuccess={receipt.isSuccess}
      loading={receipt.isLoading}
      errorMessage={error?.message ?? receipt.error?.message ?? ''}
      transactionHash={hash}
    />
  ) : null
  return { write, loading }
}

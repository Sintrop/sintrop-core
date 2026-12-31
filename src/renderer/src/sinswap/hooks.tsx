import { JSX, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { Abi, formatUnits, parseUnits } from 'viem'
import { useWaitForTransactionReceipt } from 'wagmi'
import { TransactionLoading } from '@renderer/components/TransactionLoading/TransactionLoading'
import { erc20Abi, sinswap } from '@renderer/sinswap/sinswap'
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

/**
 * Queries keyed by block (the last item of the key) are read again on every block. This keeps the
 * previous values on screen meanwhile, but only when the rest of the key is the same.
 */
export function keepAcrossBlocks<T>(
  key: readonly unknown[]
): (previous: T | undefined, query?: { queryKey: readonly unknown[] }) => T | undefined {
  const identity = (list: readonly unknown[]): string => JSON.stringify(list.slice(0, -1))
  return (previous, query) =>
    query && identity(query.queryKey) === identity(key) ? previous : undefined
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

export interface TxStep {
  /** what this transaction does, shown when there is more than one */
  label: string
  address: string
  abi: Abi
  functionName: string
  /** built when the step is sent, so a deadline counts from that moment */
  args: () => unknown[]
  value?: bigint
}

/** Lets the router move exactly `amount` of a token, before the transaction that uses it. */
export const approveStep = (label: string, token: string, amount: bigint): TxStep => ({
  label,
  address: token,
  abi: erc20Abi,
  functionName: 'approve',
  args: () => [sinswap!.router.address, amount]
})

/**
 * Sends transactions in order, each one after the previous is mined, and shows the progress.
 * Closing the window stops the steps that were not sent yet.
 */
export function useTx(onDone?: () => void): {
  run: (steps: TxStep[]) => void
  loading: JSX.Element | null
} {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { writeContract, data: hash, isPending, isError, error } = useWriteContract()
  const receipt = useWaitForTransactionReceipt({ hash })
  const [open, setOpen] = useState(false)
  const [steps, setSteps] = useState<TxStep[]>([])
  const [index, setIndex] = useState(0)
  const continuedFrom = useRef<string>(undefined)
  const isLast = index >= steps.length - 1

  function send(list: TxStep[], position: number): void {
    const { address, abi, functionName, args, value } = list[position]
    setIndex(position)
    writeContract({ address, abi, functionName, args: args(), value })
  }

  function run(list: TxStep[]): void {
    setSteps(list)
    setOpen(true)
    send(list, 0)
  }

  useEffect(() => {
    if (!open || isLast || !hash || !receipt.isSuccess || continuedFrom.current === hash) return
    continuedFrom.current = hash
    send(steps, index + 1)
  })

  const loading = open ? (
    <TransactionLoading
      step={
        steps.length > 1
          ? t('txLoading.step', {
              current: index + 1,
              total: steps.length,
              label: steps[index].label
            })
          : undefined
      }
      close={() => setOpen(false)}
      ok={() => {
        setOpen(false)
        queryClient.invalidateQueries({ queryKey: ['sinswap'] })
        onDone?.()
      }}
      isError={isError || receipt.isError}
      isPending={isPending}
      isSuccess={receipt.isSuccess && isLast}
      loading={receipt.isLoading}
      errorMessage={error?.message ?? receipt.error?.message ?? ''}
      transactionHash={hash}
    />
  ) : null
  return { run, loading }
}

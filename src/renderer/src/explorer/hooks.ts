import { keepPreviousData, useQuery, UseQueryResult } from '@tanstack/react-query'
import { useBlockNumber } from 'wagmi'
import { getBlockRange } from './lib/chain'
import { Block, Transaction } from './lib/types'

/** Latest block, from the single block watcher of the top bar (no extra polling). */
export function useLatestBlock(): number | undefined {
  const { data } = useBlockNumber()
  return data !== undefined ? Number(data) : undefined
}

/** The last `count` blocks with their transactions, newest first. */
export function useRecentBlocks(count: number): UseQueryResult<Block<Transaction>[]> {
  const latest = useLatestBlock()

  return useQuery({
    queryKey: ['explorer', 'recentBlocks', count, latest],
    queryFn: () => getBlockRange(latest! - count + 1, latest!),
    enabled: latest !== undefined,
    placeholderData: keepPreviousData,
    staleTime: Infinity
  })
}

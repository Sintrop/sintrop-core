import { keepPreviousData, useQuery, UseQueryResult } from '@tanstack/react-query'
import { useBlockNumber } from 'wagmi'
import { getBlockRange } from './lib/chain'
import { Block, Transaction } from './lib/types'

/**
 * Latest block, from the single block watcher of the top bar (no extra polling).
 * wagmi keeps `watch` in the query key, so this reads the same key as the watcher with the
 * query disabled: it never fetches or watches by itself, it only follows the shared cache.
 */
export function useLatestBlock(): number | undefined {
  const { data } = useBlockNumber({ watch: true, query: { enabled: false } })
  return data !== undefined ? Number(data) : undefined
}

/** ~20 minutes of blocks at ~12.7 s per block: average block time, hashrate and recent miners. */
export const RECENT_WINDOW = 100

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

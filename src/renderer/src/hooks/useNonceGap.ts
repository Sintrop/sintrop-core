import { useQuery } from '@tanstack/react-query'
import { usePublicClient } from 'wagmi'

export interface NonceGap {
  /** number the wallet gave to the transaction */
  sent: number
  /** next number the network accepts from the account */
  expected: number
}

/**
 * A wallet whose local history does not match the network can skip numbers (nonces). The node then
 * keeps the transaction in its queue and no miner includes it until the missing numbers are used.
 */
export function useNonceGap(hash: `0x${string}` | undefined, enabled: boolean): NonceGap | null {
  const client = usePublicClient()
  const { data } = useQuery({
    queryKey: ['nonceGap', hash],
    enabled: enabled && !!hash && !!client,
    refetchInterval: 15_000,
    queryFn: async (): Promise<NonceGap | null> => {
      if (!client || !hash) return null
      const tx = await client.getTransaction({ hash }).catch(() => null)
      if (!tx || tx.blockNumber !== null) return null
      // "pending" already counts this transaction when it is next in line
      const expected = await client.getTransactionCount({ address: tx.from, blockTag: 'pending' })
      return tx.nonce >= expected ? { sent: tx.nonce, expected } : null
    }
  })
  return (enabled && data) || null
}

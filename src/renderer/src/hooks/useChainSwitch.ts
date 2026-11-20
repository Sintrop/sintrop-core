import { useAccount, useSwitchChain } from 'wagmi'
import { sintrop } from '@renderer/chains/sintrop'

interface ReturnUseEnsureChain {
  ensureChain: () => Promise<boolean>
}

/**
 * Makes sure the connected wallet is on the Sintrop network before a transaction.
 * Returns false when the wallet refuses to switch.
 */
export function useEnsureChain(): ReturnUseEnsureChain {
  const { chainId } = useAccount()
  const { switchChainAsync } = useSwitchChain()

  async function ensureChain(): Promise<boolean> {
    if (chainId === sintrop.id) return true

    try {
      await switchChainAsync({ chainId: sintrop.id })
      return true
    } catch {
      return false
    }
  }

  return { ensureChain }
}

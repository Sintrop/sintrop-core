import { useSwitchChain as useSwitchChainHook } from 'wagmi'
import { sintrop } from '@renderer/chains/sintrop'

interface ReturnUseSwitchChain {
  switchChain: () => Promise<void>
  isSuccess: boolean
}
export function useSwitchChain(): ReturnUseSwitchChain {
  const { switchChain: handleSwitch, isSuccess } = useSwitchChainHook()

  async function switchChain(): Promise<void> {
    handleSwitch({ chainId: sintrop.id })
  }

  return {
    switchChain,
    isSuccess
  }
}

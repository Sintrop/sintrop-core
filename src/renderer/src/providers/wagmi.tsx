import React, { useMemo } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, WagmiProvider, createConfig } from 'wagmi'
import { metaMask } from 'wagmi/connectors'
import { sintrop } from '@renderer/chains/sintrop'
import { useSettingsContext } from '@renderer/hooks/useSettingsContext'

const client = new QueryClient()

export function WagmiProviderContainer({
  children
}: {
  children: React.ReactNode
}): React.JSX.Element {
  const { rpcUrl } = useSettingsContext()

  // Recreated only when the RPC chosen in the settings changes.
  const config = useMemo(
    () =>
      createConfig({
        ssr: false,
        pollingInterval: 12_000,
        chains: [sintrop],
        connectors: [metaMask()],
        transports: {
          [sintrop.id]: http(rpcUrl || undefined)
        }
      }),
    [rpcUrl]
  )

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </WagmiProvider>
  )
}

import React, { useEffect, useRef } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { custom, http, WagmiProvider, createConfig } from 'wagmi'
import { metaMask } from 'wagmi/connectors'
import { sintrop } from '@renderer/chains/sintrop'
import { useSettingsContext } from '@renderer/hooks/useSettingsContext'
import { getRpcUrl, setRpcUrl } from '@renderer/services/rpcUrl'

const queryClient = new QueryClient()

const httpTransports = new Map<string, ReturnType<ReturnType<typeof http>>>()

function readTransport(): ReturnType<ReturnType<typeof http>> {
  const url = getRpcUrl()
  let transport = httpTransports.get(url)
  if (!transport) {
    transport = http(url)({ chain: sintrop })
    httpTransports.set(url, transport)
  }
  return transport
}

// Created once: building the config on every render would recreate the connector and drop the session.
const config = createConfig({
  ssr: false,
  chains: [sintrop],
  pollingInterval: 12_000,
  // The desktop app pairs with MetaMask mobile by QR code. Over that channel SDK-specific calls
  // can stay unanswered, so the app connects plainly and selects Sintrop on the first transaction.
  connectors: [
    metaMask({
      dappMetadata: { name: 'Sintrop Core', url: 'https://www.sintrop.com' }
    })
  ],
  transports: {
    [sintrop.id]: custom({ request: (args) => readTransport().request(args) })
  }
})

export function WagmiProviderContainer({
  children
}: {
  children: React.ReactNode
}): React.JSX.Element {
  const { rpcUrl } = useSettingsContext()
  const previousRpc = useRef(rpcUrl)
  setRpcUrl(rpcUrl)

  useEffect(() => {
    if (previousRpc.current === rpcUrl) return
    previousRpc.current = rpcUrl
    // Data read from the previous RPC may be stale or missing: read everything again.
    queryClient.invalidateQueries()
  }, [rpcUrl])

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  )
}

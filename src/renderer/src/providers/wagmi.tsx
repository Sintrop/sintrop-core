import React, { useEffect, useRef } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { custom, http, WagmiProvider, createConfig } from 'wagmi'
import { metaMask } from 'wagmi/connectors'
import { hardwareWallet } from '@sintrop/hardware-wallet'
import { sintrop } from '@renderer/chains/sintrop'
import { useSettingsContext } from '@renderer/hooks/useSettingsContext'
import { setRpcUrl, withRpcFallback } from '@renderer/services/rpcUrl'
import { createSigner } from '@renderer/wallet/hardwareSigners'
import { chooseHardwareSession } from '@renderer/wallet/chooserStore'
import { WalletChooser } from '@renderer/wallet/WalletChooser'

const queryClient = new QueryClient()

const httpTransports = new Map<string, ReturnType<ReturnType<typeof http>>>()

function readTransport(url: string): ReturnType<ReturnType<typeof http>> {
  let transport = httpTransports.get(url)
  if (!transport) {
    // one quick retry: when an RPC is down the next official one answers instead
    transport = http(url, { retryCount: 1 })({ chain: sintrop })
    httpTransports.set(url, transport)
  }
  return transport
}

/** Failures to reach the node (HTTP errors, timeouts); errors returned by the node pass through. */
function isUnreachable(error: unknown): boolean {
  const name = (error as { name?: string })?.name
  return name === 'HttpRequestError' || name === 'TimeoutError'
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
    }),
    // OneKey; the account is picked in the app's wallet chooser.
    hardwareWallet({
      createSigner,
      chooseSession: () => chooseHardwareSession(),
      rpc: (method, params) =>
        withRpcFallback((url) => readTransport(url).request({ method, params }), isUnreachable)
    })
  ],
  transports: {
    [sintrop.id]: custom({
      request: (args) => withRpcFallback((url) => readTransport(url).request(args), isUnreachable)
    })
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
      <QueryClientProvider client={queryClient}>
        {children}
        <WalletChooser />
      </QueryClientProvider>
    </WagmiProvider>
  )
}

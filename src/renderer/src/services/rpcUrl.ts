import { sintrop } from '@renderer/chains/sintrop'

/** RPC chosen in the settings. Every read of the app (wagmi and the explorer) goes through it. */
let rpcUrl: string = sintrop.rpcUrls.default.http[0]

export function getRpcUrl(): string {
  return rpcUrl
}

export function setRpcUrl(url: string | undefined): void {
  if (url) rpcUrl = url
}

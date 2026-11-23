import { sintrop } from '@renderer/chains/sintrop'

export type ServerStatus =
  | { state: 'checking' }
  | { state: 'ok'; ms: number; block?: number; version?: string }
  | { state: 'wrongChain'; ms: number; chainId: number }
  | { state: 'down'; reason: string }

const TIMEOUT_MS = 8_000

function failure(error: unknown): ServerStatus {
  const name = (error as { name?: string })?.name
  if (name === 'TimeoutError' || name === 'AbortError') return { state: 'down', reason: 'timeout' }
  const message = error instanceof Error ? error.message : String(error)
  const status = message.match(/\b(\d{3})\b/)
  return { state: 'down', reason: status ? `HTTP ${status[1]}` : 'offline' }
}

/** Network id and latest block in one batch: a node of another network is flagged. */
export async function checkRpc(url: string): Promise<ServerStatus> {
  const start = performance.now()
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([
        { jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] },
        { jsonrpc: '2.0', id: 2, method: 'eth_blockNumber', params: [] }
      ]),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    if (!response.ok) return { state: 'down', reason: `HTTP ${response.status}` }
    const body = (await response.json()) as { id: number; result?: string }[]
    const ms = Math.round(performance.now() - start)
    const result = (id: number): string | undefined =>
      Array.isArray(body) ? body.find((item) => item.id === id)?.result : undefined
    const chainId = Number(result(1))
    const block = Number(result(2))
    if (!chainId) return { state: 'down', reason: 'RPC' }
    if (chainId !== sintrop.id) return { state: 'wrongChain', ms, chainId }
    return { state: 'ok', ms, block }
  } catch (error) {
    return failure(error)
  }
}

/** Version of the node behind the IPFS API (asked by the main process, see src/main/ipfs.ts). */
export async function checkIpfsApi(url: string): Promise<ServerStatus> {
  const start = performance.now()
  try {
    const version = await window.api.ipfsVersion(url)
    return { state: 'ok', ms: Math.round(performance.now() - start), version }
  } catch (error) {
    return failure(error)
  }
}

/** Reads an empty file whose content is inside its own hash, so the gateway answers at once. */
export async function checkIpfsGateway(url: string): Promise<ServerStatus> {
  const start = performance.now()
  try {
    const response = await fetch(`${url}/ipfs/bafkqaaa`, {
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
    if (!response.ok) return { state: 'down', reason: `HTTP ${response.status}` }
    return { state: 'ok', ms: Math.round(performance.now() - start) }
  } catch (error) {
    return failure(error)
  }
}

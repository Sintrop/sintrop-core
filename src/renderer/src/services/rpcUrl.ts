import { useSyncExternalStore } from 'react'

/** RPCs run by Sintrop. If the one in use stops answering, the app moves to the next. */
export const OFFICIAL_RPCS = ['https://rpc.sintrop.com', 'https://rpc2.sintrop.com']

/** A failed RPC is skipped for this long before the app tries it again. */
const RETRY_AFTER_MS = 60_000

/** RPC chosen in the settings. */
let selected = OFFICIAL_RPCS[0]
/** RPC answering right now: the chosen one, or another official RPC while it is down. */
let active = selected
const failedAt = new Map<string, number>()
const listeners = new Set<() => void>()

function setActive(url: string): void {
  if (active === url) return
  active = url
  listeners.forEach((listener) => listener())
}

/** RPC in use. Every read of the app (wagmi and the explorer) goes through it. */
export function getRpcUrl(): string {
  return active
}

export function getSelectedRpc(): string {
  return selected
}

export function setRpcUrl(url: string | undefined): void {
  if (!url || url === selected) return
  selected = url
  failedAt.clear()
  setActive(url)
}

export const isOfficialRpc = (url: string): boolean => OFFICIAL_RPCS.includes(url)

/**
 * Order in which the RPCs are tried: the chosen one first, then the other official ones, leaving
 * for last those that failed a moment ago. A custom RPC (a local node, for example) is used alone,
 * so data of different networks is never mixed.
 */
function candidates(): string[] {
  if (!isOfficialRpc(selected)) return [selected]
  const ordered = [selected, ...OFFICIAL_RPCS.filter((url) => url !== selected)]
  const now = Date.now()
  const recentFailure = (url: string): boolean => now - (failedAt.get(url) ?? 0) < RETRY_AFTER_MS
  return [...ordered.filter((url) => !recentFailure(url)), ...ordered.filter(recentFailure)]
}

/**
 * Runs `request` on the first RPC that answers. Only failures to reach the node move to the next
 * RPC: an error returned by the node itself (a reverted call, for example) is passed on as is.
 */
export async function withRpcFallback<T>(
  request: (url: string) => Promise<T>,
  isUnreachable: (error: unknown) => boolean
): Promise<T> {
  let lastError: unknown
  for (const url of candidates()) {
    try {
      const result = await request(url)
      failedAt.delete(url)
      setActive(url)
      return result
    } catch (error) {
      if (!isUnreachable(error)) {
        setActive(url)
        throw error
      }
      failedAt.set(url, Date.now())
      lastError = error
    }
  }
  throw lastError
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** RPC in use, updated when the app moves to another official RPC. */
export function useActiveRpc(): string {
  return useSyncExternalStore(subscribe, getRpcUrl)
}

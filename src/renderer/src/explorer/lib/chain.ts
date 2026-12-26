import { rpc, rpcBatch, RpcError } from './rpc'
import { numberToHex } from './format'
import { Block, Log, Receipt, Transaction } from './types'

export type BlockId = number | bigint | string

function blockParams(id: BlockId): [string, string] {
  if (typeof id === 'string' && /^0x[0-9a-f]{64}$/i.test(id)) return ['eth_getBlockByHash', id]
  const tag = typeof id === 'string' && !/^\d+$/.test(id) ? id : numberToHex(BigInt(id))
  return ['eth_getBlockByNumber', tag]
}

export function getBlock(id: BlockId): Promise<Block | null> {
  const [method, param] = blockParams(id)
  return rpc(method, [param, false])
}

export function getBlockWithTxs(id: BlockId): Promise<Block<Transaction> | null> {
  const [method, param] = blockParams(id)
  return rpc(method, [param, true])
}

export const getLatestBlockNumber = (): Promise<string> => rpc<string>('eth_blockNumber')
export const getTransaction = (hash: string): Promise<Transaction | null> =>
  rpc('eth_getTransactionByHash', [hash])
export const getReceipt = (hash: string): Promise<Receipt | null> =>
  rpc('eth_getTransactionReceipt', [hash])
export const getBalance = (address: string): Promise<string> =>
  rpc('eth_getBalance', [address, 'latest'])
export const getTransactionCount = (address: string): Promise<string> =>
  rpc('eth_getTransactionCount', [address, 'latest'])
export const getCode = (address: string): Promise<string> => rpc('eth_getCode', [address, 'latest'])
export const getGasPrice = (): Promise<string> => rpc('eth_gasPrice')
export const getTxPoolStatus = (): Promise<{ pending: string; queued: string }> =>
  rpc('txpool_status')
export const ethCall = (to: string, data: string): Promise<string> =>
  rpc('eth_call', [{ to, data }, 'latest'])

/**
 * Output of the revert of a failed transaction, or null when it can no longer be known. The call is
 * repeated on the state of the previous block, which nodes keep only for about 128 blocks.
 */
export async function getRevertOutput(tx: Transaction): Promise<string | null> {
  if (!tx.blockNumber) return null
  const call = {
    from: tx.from,
    ...(tx.to && { to: tx.to }),
    gas: tx.gas,
    value: tx.value,
    data: tx.input
  }
  try {
    await rpc('eth_call', [call, numberToHex(BigInt(tx.blockNumber) - 1n)])
    return null
  } catch (error) {
    // code 3: the call reverted; any other error says nothing about the transaction
    if (error instanceof RpcError && error.code === 3) return error.data ?? '0x'
    return null
  }
}

export interface NodeInfo {
  client: string | null
  peers: number | null
  syncing: boolean | null
  latencyMs: number
}

/** Status of the node behind the RPC the app is using. */
export async function getNodeInfo(): Promise<NodeInfo> {
  const started = Date.now()
  const settled = await Promise.allSettled([
    rpc<string>('web3_clientVersion'),
    rpc<string>('net_peerCount'),
    rpc<unknown>('eth_syncing')
  ])
  const value = <T>(i: number): T | undefined =>
    settled[i].status === 'fulfilled' ? (settled[i] as PromiseFulfilledResult<T>).value : undefined
  const peers = value<string>(1)
  const syncing = value<unknown>(2)
  return {
    client: value<string>(0) ?? null,
    peers: peers ? Number(BigInt(peers)) : null,
    syncing: syncing === undefined ? null : syncing !== false,
    latencyMs: Date.now() - started
  }
}

const blockCache = new Map<number, Block<Transaction>>()
const BLOCK_CACHE_LIMIT = 2000
// the newest blocks can still be replaced by a reorg, so they are always fetched again
const REORG_DEPTH = 3

/** A contiguous range of full blocks (newest first), reusing the blocks already loaded. */
export async function getBlockRange(from: number, to: number): Promise<Block<Transaction>[]> {
  const numbers: number[] = []
  for (let n = to; n >= Math.max(0, from); n--) numbers.push(n)

  const missing = numbers.filter((n) => n > to - REORG_DEPTH || !blockCache.has(n))
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100)
    const blocks = await rpcBatch<Block<Transaction> | null>(
      chunk.map((n) => ({ method: 'eth_getBlockByNumber', params: [numberToHex(n), true] }))
    )
    blocks.forEach((block, j) => block && blockCache.set(chunk[j], block))
  }

  if (blockCache.size > BLOCK_CACHE_LIMIT) {
    const oldest = [...blockCache.keys()]
      .sort((a, b) => a - b)
      .slice(0, blockCache.size - BLOCK_CACHE_LIMIT)
    oldest.forEach((n) => blockCache.delete(n))
  }

  return numbers.map((n) => blockCache.get(n)).filter((b): b is Block<Transaction> => !!b)
}

export function getLogs(filter: {
  address?: string | string[]
  topics?: (string | null)[]
  fromBlock?: number
  toBlock?: number
}): Promise<Log[]> {
  return rpc('eth_getLogs', [
    {
      address: filter.address,
      topics: filter.topics,
      fromBlock: numberToHex(filter.fromBlock ?? 0),
      toBlock: filter.toBlock !== undefined ? numberToHex(filter.toBlock) : 'latest'
    }
  ])
}

const timestampCache = new Map<number, number>()

/** Block timestamps (seconds) for a list of block numbers, fetched in batches. */
export async function getBlockTimestamps(numbers: number[]): Promise<Map<number, number>> {
  const missing = [...new Set(numbers)].filter((n) => !timestampCache.has(n))
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100)
    const blocks = await rpcBatch<{ timestamp: string } | null>(
      chunk.map((n) => ({ method: 'eth_getBlockByNumber', params: [numberToHex(n), false] }))
    )
    blocks.forEach(
      (block, j) => block && timestampCache.set(chunk[j], Number(BigInt(block.timestamp)))
    )
  }
  return new Map(numbers.map((n) => [n, timestampCache.get(n) ?? 0]))
}

interface Header {
  number: string
  timestamp: string
  difficulty: string
  miner: string
}

async function headers(numbers: number[]): Promise<Header[]> {
  const out: Header[] = []
  for (let i = 0; i < numbers.length; i += 100) {
    const list = await rpcBatch<Header | null>(
      numbers
        .slice(i, i + 100)
        .map((n) => ({ method: 'eth_getBlockByNumber', params: [numberToHex(n), false] }))
    )
    for (const header of list) if (header) out.push(header)
  }
  return out
}

export const HISTORY_RANGES = {
  '1d': 86_400,
  '7d': 7 * 86_400,
  '30d': 30 * 86_400,
  '90d': 90 * 86_400
} as const
export type HistoryRange = keyof typeof HISTORY_RANGES

export interface HistoryPoint {
  block: number
  timestamp: number
  difficulty: number
  /** average seconds per block since the previous point */
  blockTime: number | null
}

/** Estimates how many blocks cover `seconds` from the recent average block time. */
async function blocksFor(latest: number, seconds: number): Promise<number> {
  const probe = Math.min(2000, latest)
  const [a, b] = await headers([latest - probe, latest])
  const avg = (Number(BigInt(b.timestamp)) - Number(BigInt(a.timestamp))) / probe || 13
  return Math.min(latest, Math.ceil(seconds / avg))
}

/** Difficulty and block time sampled over a period (`points` evenly spaced blocks). */
export async function getHistory(range: HistoryRange, points = 120): Promise<HistoryPoint[]> {
  const latest = Number(BigInt(await getLatestBlockNumber()))
  const span = await blocksFor(latest, HISTORY_RANGES[range])
  const step = Math.max(1, Math.floor(span / points))
  const numbers: number[] = []
  for (let n = latest - step * points; n <= latest; n += step) if (n >= 0) numbers.push(n)

  const list = await headers(numbers)
  return list.map((h, i) => {
    const prev = list[i - 1]
    const block = Number(BigInt(h.number))
    const timestamp = Number(BigInt(h.timestamp))
    return {
      block,
      timestamp,
      difficulty: Number(BigInt(h.difficulty)),
      blockTime: prev
        ? (timestamp - Number(BigInt(prev.timestamp))) / (block - Number(BigInt(prev.number)))
        : null
    }
  })
}

export interface MinerShare {
  miner: string
  blocks: number
  share: number
}

/** Miner share over the last ~24 h, from every `sample`-th block (an estimate). */
export async function getMinerShares(
  sample = 6
): Promise<{ miners: MinerShare[]; sample: number }> {
  const latest = Number(BigInt(await getLatestBlockNumber()))
  const span = await blocksFor(latest, HISTORY_RANGES['1d'])
  const numbers: number[] = []
  for (let n = latest; n > latest - span; n -= sample) numbers.push(n)

  const list = await headers(numbers)
  const counts = new Map<string, number>()
  for (const h of list) counts.set(h.miner, (counts.get(h.miner) ?? 0) + 1)
  const miners = [...counts.entries()]
    .map(([miner, count]) => ({
      miner,
      blocks: Math.round((count / list.length) * span),
      share: count / list.length
    }))
    .sort((a, b) => b.share - a.share)
  return { miners, sample }
}

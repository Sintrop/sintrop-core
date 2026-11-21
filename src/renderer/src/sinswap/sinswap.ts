import {
  Abi,
  decodeFunctionResult,
  encodeFunctionData,
  formatUnits,
  getAddress,
  parseAbi
} from 'viem'
import { deployedContracts } from '@renderer/data/apps'
import { rpc, rpcBatch } from '@renderer/explorer/lib/rpc'
import { rcToken } from '@renderer/explorer/lib/protocol'

/**
 * Sinswap: Uniswap v2 pools on the Sintrop network. SIN is used through WSIN, its ERC-20 form;
 * the router wraps and unwraps it in the same transaction.
 */
const versionNumber = (version: string): number => Number(version.replace(/\D/g, '')) || 0

function latest(name: string): { address: `0x${string}`; abi: Abi } | undefined {
  const contract = deployedContracts
    .filter((item) => item.name === name)
    .sort((a, b) => versionNumber(b.version) - versionNumber(a.version))[0]
  return contract
    ? { address: contract.address as `0x${string}`, abi: contract.abi as Abi }
    : undefined
}

export const sinswap = (() => {
  const wsin = latest('WSIN')
  const factory = latest('UniswapV2Factory')
  const router = latest('UniswapV2Router02')
  return wsin && factory && router ? { wsin, factory, router } : undefined
})()

export const erc20Abi = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address, address) view returns (uint256)',
  'function approve(address, uint256) returns (bool)'
])

export const pairAbi = parseAbi([
  'function token0() view returns (address)',
  'function token1() view returns (address)',
  'function getReserves() view returns (uint112, uint112, uint32)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address, address) view returns (uint256)'
])

export const ZERO = '0x0000000000000000000000000000000000000000'

export interface Token {
  /** zero address for SIN */
  address: `0x${string}`
  symbol: string
  name: string
  decimals: number
}

export const SIN: Token = { address: ZERO, symbol: 'SIN', name: 'SINTROP', decimals: 18 }
export const RC: Token | undefined = rcToken
  ? {
      address: getAddress(rcToken.address),
      symbol: 'RC',
      name: 'Regeneration Credit',
      decimals: 18
    }
  : undefined

export const isSin = (token: Token): boolean => token.address === ZERO
/** The ERC-20 used inside the pools: WSIN for SIN. */
export const poolAddress = (token: Token): `0x${string}` =>
  isSin(token) ? sinswap!.wsin.address : token.address

type Call = { abi: Abi; address: string; functionName: string; args?: unknown[] }

/** Reads several contract calls in one JSON-RPC batch. */
export async function readMany(calls: Call[]): Promise<unknown[]> {
  if (calls.length === 0) return []
  const results = await rpcBatch<string>(
    calls.map((call) => ({
      method: 'eth_call',
      params: [
        {
          to: call.address,
          data: encodeFunctionData({
            abi: call.abi,
            functionName: call.functionName,
            args: call.args ?? []
          })
        },
        'latest'
      ]
    }))
  )
  return results.map((data, i) =>
    decodeFunctionResult({
      abi: calls[i].abi,
      functionName: calls[i].functionName,
      data: data as `0x${string}`
    })
  )
}

const RESERVED_SYMBOLS = ['SIN', 'WSIN', 'RC']

/**
 * Symbol, name and decimals of an ERC-20 at `address`. Any token can name itself SIN or RC, so
 * these symbols get the short address appended, and only the official tokens show them alone.
 */
export async function readToken(address: string): Promise<Token> {
  const [symbol, name, decimals] = await readMany([
    { abi: erc20Abi, address, functionName: 'symbol' },
    { abi: erc20Abi, address, functionName: 'name' },
    { abi: erc20Abi, address, functionName: 'decimals' }
  ])
  const checksum = getAddress(address)
  const reserved = RESERVED_SYMBOLS.includes(String(symbol).trim().toUpperCase())
  return {
    address: checksum,
    symbol: reserved
      ? `${String(symbol)} (${checksum.slice(0, 6)}…${checksum.slice(-4)})`
      : String(symbol),
    name: String(name),
    decimals: Number(decimals)
  }
}

export interface Pool {
  pair: `0x${string}`
  tokenA: Token
  tokenB: Token
  /** reserves in the order of tokenA, tokenB */
  reserveA: bigint
  reserveB: bigint
  totalSupply: bigint
}

/** Pool of two tokens, or null when it was not created yet. */
export async function getPool(tokenA: Token, tokenB: Token): Promise<Pool | null> {
  if (!sinswap) return null
  const [pair] = await readMany([
    {
      ...sinswap.factory,
      functionName: 'getPair',
      args: [poolAddress(tokenA), poolAddress(tokenB)]
    }
  ])
  if (pair === ZERO) return null
  const address = pair as `0x${string}`
  const [token0, reserves, totalSupply] = await readMany([
    { abi: pairAbi, address, functionName: 'token0' },
    { abi: pairAbi, address, functionName: 'getReserves' },
    { abi: pairAbi, address, functionName: 'totalSupply' }
  ])
  const [reserve0, reserve1] = reserves as [bigint, bigint, number]
  const aIsToken0 = (token0 as string).toLowerCase() === poolAddress(tokenA).toLowerCase()
  return {
    pair: address,
    tokenA,
    tokenB,
    reserveA: aIsToken0 ? reserve0 : reserve1,
    reserveB: aIsToken0 ? reserve1 : reserve0,
    totalSupply: totalSupply as bigint
  }
}

/** Every pool created in the factory. */
export async function getAllPools(): Promise<Pool[]> {
  if (!sinswap) return []
  const [length] = await readMany([{ ...sinswap.factory, functionName: 'allPairsLength' }])
  const count = Number(length)
  if (count === 0) return []
  const pairs = (await readMany(
    Array.from({ length: count }, (_, i) => ({
      ...sinswap!.factory,
      functionName: 'allPairs',
      args: [BigInt(i)]
    }))
  )) as string[]
  const tokens = (await readMany(
    pairs.flatMap((address) => [
      { abi: pairAbi, address, functionName: 'token0' },
      { abi: pairAbi, address, functionName: 'token1' }
    ])
  )) as string[]
  const unique = [...new Set(tokens.map((address) => address.toLowerCase()))]
  const known = new Map<string, Token>()
  for (const address of unique) known.set(address, await tokenFor(address))
  const pools: Pool[] = []
  for (let i = 0; i < pairs.length; i++) {
    const pool = await getPool(
      known.get(tokens[i * 2].toLowerCase())!,
      known.get(tokens[i * 2 + 1].toLowerCase())!
    )
    if (pool) pools.push(pool)
  }
  return pools
}

/** WSIN shows as SIN and the RC token as RC; any other token is read from the chain. */
export async function tokenFor(address: string): Promise<Token> {
  if (sinswap && address.toLowerCase() === sinswap.wsin.address.toLowerCase()) return SIN
  if (RC && address.toLowerCase() === RC.address.toLowerCase()) return RC
  return readToken(address)
}

/** Amount received for `amountIn` along tokenIn -> tokenOut, with the 0.3% fee. */
export async function quote(amountIn: bigint, tokenIn: Token, tokenOut: Token): Promise<bigint> {
  const [amounts] = await readMany([
    {
      ...sinswap!.router,
      functionName: 'getAmountsOut',
      args: [amountIn, [poolAddress(tokenIn), poolAddress(tokenOut)]]
    }
  ])
  return (amounts as bigint[])[1]
}

/** Balance of `owner` in SIN (native) or in an ERC-20. */
export async function balanceOf(token: Token, owner: string): Promise<bigint> {
  if (isSin(token)) return BigInt(await rpc<string>('eth_getBalance', [owner, 'latest']))
  const [balance] = await readMany([
    { abi: erc20Abi, address: token.address, functionName: 'balanceOf', args: [owner] }
  ])
  return balance as bigint
}

export async function allowance(token: string, owner: string, spender: string): Promise<bigint> {
  const [value] = await readMany([
    { abi: erc20Abi, address: token, functionName: 'allowance', args: [owner, spender] }
  ])
  return value as bigint
}

/** Price of 1 tokenA in tokenB from the reserves (no fee, no impact). */
export function midPrice(pool: Pool): number {
  const a = Number(formatUnits(pool.reserveA, pool.tokenA.decimals))
  const b = Number(formatUnits(pool.reserveB, pool.tokenB.decimals))
  return a > 0 ? b / a : 0
}

/** How much the trade moves the price, from 0 to 1. */
export function priceImpact(pool: Pool, amountIn: bigint, amountOut: bigint): number {
  const reserveIn = Number(formatUnits(pool.reserveA, pool.tokenA.decimals))
  const reserveOut = Number(formatUnits(pool.reserveB, pool.tokenB.decimals))
  const inValue = Number(formatUnits(amountIn, pool.tokenA.decimals))
  const outValue = Number(formatUnits(amountOut, pool.tokenB.decimals))
  if (!reserveIn || !inValue) return 0
  const ideal = inValue * (reserveOut / reserveIn)
  return ideal > 0 ? Math.max(0, 1 - outValue / ideal) : 0
}

/** Minimum accepted after `slippage` (e.g. 0.005 for 0.5%). */
export const withSlippage = (amount: bigint, slippage: number): bigint =>
  (amount * BigInt(Math.round((1 - slippage) * 10_000))) / 10_000n

/** Unix time `minutes` from now, as the router deadline. */
export const deadline = (minutes = 20): bigint =>
  BigInt(Math.floor(Date.now() / 1000) + minutes * 60)

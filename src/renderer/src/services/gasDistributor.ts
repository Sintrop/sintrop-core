import { Abi, decodeFunctionResult, encodeFunctionData, hexToBigInt } from 'viem'
import { deployedContracts } from '@renderer/data/apps'
import { ethCall, getBalance } from '@renderer/explorer/lib/chain'
import { rpc } from '@renderer/explorer/lib/rpc'

/** Latest published version of the SinGasDistributor. */
export const gasDistributor = deployedContracts
  .filter((contract) => contract.name === 'SinGasDistributor')
  .sort((a, b) => Number(b.version.slice(1)) - Number(a.version.slice(1)))[0]

/**
 * A claim costs about 73,000 to 104,000 gas; nodes take a gas-free claim only up to 200,000.
 * 150,000 leaves room without reaching that limit.
 */
export const GAS_CLAIM_LIMIT = 150_000n

/** Reasons the contract gives in checkClaim, in its enum order. */
const REFUSALS = [
  'none',
  'notAWallet',
  'alreadyClaimed',
  'hasBalance',
  'windowLimitReached',
  'distributorEmpty'
] as const
export type ClaimStatus = (typeof REFUSALS)[number] | 'notNew'

async function read<T>(functionName: string, args: unknown[] = []): Promise<T> {
  const abi = gasDistributor.abi as Abi
  const data = await ethCall(
    gasDistributor.address,
    encodeFunctionData({ abi, functionName, args })
  )
  return decodeFunctionResult({ abi, functionName, data: data as `0x${string}` }) as T
}

export interface DistributorInfo {
  held: bigint
  dripAmount: bigint
  claimsLeft: bigint
  maxClaims: bigint
  claimsCount: bigint
}

export async function getDistributorInfo(): Promise<DistributorInfo> {
  const [held, dripAmount, claimsLeft, maxClaims, claimsCount] = await Promise.all([
    read<bigint>('held'),
    read<bigint>('dripAmount'),
    read<bigint>('claimsLeftInWindow'),
    read<bigint>('maxClaimsPerWindow'),
    read<bigint>('claimsCount')
  ])
  return { held, dripAmount, claimsLeft, maxClaims, claimsCount }
}

/**
 * Whether a wallet can claim now. Nodes take a gas-free claim only as the first transaction of a
 * wallet with no SIN, so any other wallet is refused here, before the contract is asked.
 */
export async function getClaimStatus(address: string): Promise<ClaimStatus> {
  const [refusal, balance, nonce] = await Promise.all([
    read<number>('checkClaim', [address]),
    getBalance(address),
    rpc<string>('eth_getTransactionCount', [address, 'pending'])
  ])
  const reason = REFUSALS[refusal] ?? 'notAWallet'
  if (reason === 'alreadyClaimed') return reason
  if (hexToBigInt(balance as `0x${string}`) > 0n) return 'hasBalance'
  if (hexToBigInt(nonce as `0x${string}`) > 0n) return 'notNew'
  return reason
}

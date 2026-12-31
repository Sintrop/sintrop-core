import { Abi, decodeFunctionResult, encodeFunctionData, pad } from 'viem'
import { deployedContracts } from '@renderer/data/apps'
import { decodeLog, DecodedArg, TRANSFER_TOPIC, TokenTransfer } from './decode'
import { ethCall, getLogs } from './chain'
import { Log } from './types'

export const RC_SYMBOL = 'RC'
export const RC_DECIMALS = 18

const versionNumber = (version: string): number => Number(version.replace(/\D/g, '')) || 0

/** The latest published version of a contract. */
function contractByName(name: string): { address: string; abi: Abi } | undefined {
  const contract = deployedContracts
    .filter((item) => item.name === name)
    .sort((a, b) => versionNumber(b.version) - versionNumber(a.version))[0]
  return contract ? { address: contract.address, abi: contract.abi as Abi } : undefined
}

/** Contracts of the Regeneration Credit protocol, all published versions. */
export const protocolContracts = deployedContracts.filter((contract) =>
  contract.deployment?.startsWith('RegenerationCredit/')
)

export const rcToken = contractByName('RegenerationCredit')

async function read(
  contractName: string,
  functionName: string,
  args: unknown[] = []
): Promise<unknown> {
  const contract = contractByName(contractName)
  if (!contract) throw new Error(`unknown contract ${contractName}`)
  const data = encodeFunctionData({ abi: contract.abi, functionName, args })
  const result = await ethCall(contract.address, data)
  return decodeFunctionResult({ abi: contract.abi, functionName, data: result as `0x${string}` })
}

export const USER_TYPES = [
  'undefined',
  'regenerator',
  'inspector',
  'researcher',
  'developer',
  'contributor',
  'activist',
  'supporter'
] as const
export type UserType = (typeof USER_TYPES)[number]

const PROFILE_GETTERS: Partial<Record<UserType, [string, string]>> = {
  regenerator: ['RegeneratorRules', 'getRegenerator'],
  inspector: ['InspectorRules', 'getInspector'],
  researcher: ['ResearcherRules', 'getResearcher'],
  developer: ['DeveloperRules', 'getDeveloper'],
  contributor: ['ContributorRules', 'getContributor'],
  activist: ['ActivistRules', 'getActivist'],
  supporter: ['SupporterRules', 'getSupporter']
}

export async function getUserProfile(address: string): Promise<{ type: UserType; name?: string }> {
  const typeIndex = await read('CommunityRules', 'getUser', [address])
  const type = USER_TYPES[Number(typeIndex)] ?? 'undefined'
  const getter = PROFILE_GETTERS[type]
  if (!getter) return { type }
  try {
    const profile = (await read(getter[0], getter[1], [address])) as { name?: unknown }
    return { type, name: typeof profile?.name === 'string' ? profile.name : undefined }
  } catch {
    return { type }
  }
}

export async function getTokenBalance(
  address: string
): Promise<{ balance: bigint; certified: bigint }> {
  const [balance, certified] = await Promise.all([
    read('RegenerationCredit', 'balanceOf', [address]),
    read('RegenerationCredit', 'certificate', [address])
  ])
  return { balance: balance as bigint, certified: certified as bigint }
}

export async function getTokenStats(): Promise<{
  totalSupply: bigint
  totalLocked: bigint
  totalCertified: bigint
}> {
  const [totalSupply, totalLocked, totalCertified] = await Promise.all([
    read('RegenerationCredit', 'totalSupply'),
    read('RegenerationCredit', 'totalLocked'),
    read('RegenerationCredit', 'totalCertified')
  ])
  return {
    totalSupply: totalSupply as bigint,
    totalLocked: totalLocked as bigint,
    totalCertified: totalCertified as bigint
  }
}

export interface TransferEntry extends TokenTransfer {
  blockNumber: number
  transactionHash: string
  logIndex: number
}

function toTransfer(log: Log): TransferEntry {
  return {
    token: log.address,
    from: `0x${log.topics[1].slice(26)}`,
    to: `0x${log.topics[2].slice(26)}`,
    value: BigInt(log.data),
    blockNumber: Number(BigInt(log.blockNumber)),
    transactionHash: log.transactionHash,
    logIndex: Number(BigInt(log.logIndex))
  }
}

const newestFirst = (a: TransferEntry, b: TransferEntry): number =>
  b.blockNumber - a.blockNumber || b.logIndex - a.logIndex

/** Every RC transfer sent or received by an address, newest first. */
export async function getAddressTransfers(address: string): Promise<TransferEntry[]> {
  if (!rcToken) return []
  const topic = pad(address as `0x${string}`, { size: 32 }).toLowerCase()
  const [sent, received] = await Promise.all([
    getLogs({ address: rcToken.address, topics: [TRANSFER_TOPIC, topic] }),
    getLogs({ address: rcToken.address, topics: [TRANSFER_TOPIC, null, topic] })
  ])
  const seen = new Set<string>()
  return [...sent, ...received]
    .filter((log) => {
      const key = `${log.transactionHash}:${log.logIndex}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .map(toTransfer)
    .sort(newestFirst)
}

/** Every RC transfer since the token was created, newest first. */
export async function getAllTransfers(): Promise<TransferEntry[]> {
  if (!rcToken) return []
  const logs = await getLogs({ address: rcToken.address, topics: [TRANSFER_TOPIC] })
  return logs.map(toTransfer).sort(newestFirst)
}

const ZERO = '0x0000000000000000000000000000000000000000'

/** Balances rebuilt from the transfer history (mints come from and burns go to the zero address). */
export function holdersFromTransfers(
  transfers: TransferEntry[]
): { address: string; balance: bigint }[] {
  const balances = new Map<string, bigint>()
  for (const t of transfers) {
    if (t.from !== ZERO) balances.set(t.from, (balances.get(t.from) ?? 0n) - t.value)
    if (t.to !== ZERO) balances.set(t.to, (balances.get(t.to) ?? 0n) + t.value)
  }
  return [...balances.entries()]
    .filter(([, balance]) => balance > 0n)
    .map(([address, balance]) => ({ address, balance }))
    .sort((a, b) => (b.balance > a.balance ? 1 : b.balance < a.balance ? -1 : 0))
}

export interface ProtocolEvent {
  contract?: string
  name: string
  args: DecodedArg[]
  address: string
  blockNumber: number
  transactionHash: string
  logIndex: number
}

/** Decoded events of the protocol contracts in the last `blocks` blocks, newest first. */
export async function getProtocolActivity(
  latest: number,
  blocks: number
): Promise<ProtocolEvent[]> {
  if (protocolContracts.length === 0) return []
  const logs = await getLogs({
    address: protocolContracts.map((contract) => contract.address),
    fromBlock: Math.max(0, latest - blocks)
  })
  return logs
    .map((log) => {
      const decoded = decodeLog(log)
      return {
        contract: decoded?.contract,
        name: decoded?.name ?? log.topics[0]?.slice(0, 10) ?? '?',
        args: decoded?.args ?? [],
        address: log.address,
        blockNumber: Number(BigInt(log.blockNumber)),
        transactionHash: log.transactionHash,
        logIndex: Number(BigInt(log.logIndex))
      }
    })
    .sort((a, b) => b.blockNumber - a.blockNumber || b.logIndex - a.logIndex)
}

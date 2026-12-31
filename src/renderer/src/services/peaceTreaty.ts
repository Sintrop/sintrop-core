import { Abi, decodeEventLog } from 'viem'
import { deployedContracts } from '@renderer/data/apps'
import { getLogs } from '@renderer/explorer/lib/chain'
import { hexToNumber } from '@renderer/explorer/lib/format'
import { readMany } from '@renderer/sinswap/sinswap'

/** Latest published version of the HumansPeaceTreaty. */
export const peaceTreaty = deployedContracts
  .filter((contract) => contract.name === 'HumansPeaceTreaty')
  .sort((a, b) => Number(b.version.slice(1)) - Number(a.version.slice(1)))[0]

/** Limit of the contract, in bytes. */
export const MAX_MESSAGE_LENGTH = 280

const call = (
  functionName: string,
  args: unknown[] = []
): { abi: Abi; address: string; functionName: string; args: unknown[] } => ({
  abi: peaceTreaty.abi as Abi,
  address: peaceTreaty.address,
  functionName,
  args
})

export interface TreatyTotals {
  signatures: number
  proofs: number
  pledge: string
}

export async function getTreatyTotals(): Promise<TreatyTotals> {
  const [signatures, proofs, pledge] = await readMany([
    call('totalSignatures'),
    call('totalProofs'),
    call('pledgeText')
  ])
  return { signatures: Number(signatures), proofs: Number(proofs), pledge: pledge as string }
}

export interface OwnSignature {
  signed: boolean
  signedAtBlock: number
  proofs: number
  nextProofBlock: number
}

export async function getOwnSignature(address: string): Promise<OwnSignature> {
  const [signature, next] = await readMany([
    call('getSignature', [address]),
    call('nextProofBlock', [address])
  ])
  const [signed, signedAtBlock, , proofs] = signature as [boolean, bigint, bigint, bigint]
  return {
    signed,
    signedAtBlock: Number(signedAtBlock),
    proofs: Number(proofs),
    nextProofBlock: Number(next)
  }
}

export interface Signatory {
  address: string
  block: number
  transactionHash: string
  /** message of the signature, or of the latest proof that brought one */
  message: string
  proofs: number
}

/** Valid signatures, newest first, rebuilt from the events of the contract. */
export async function getSignatories(): Promise<Signatory[]> {
  const logs = await getLogs({ address: peaceTreaty.address, fromBlock: peaceTreaty.blockNumber })
  const signatories = new Map<string, Signatory>()
  for (const log of logs) {
    const { eventName, args } = decodeEventLog({
      abi: peaceTreaty.abi as Abi,
      topics: log.topics as [`0x${string}`, ...`0x${string}`[]],
      data: log.data as `0x${string}`
    }) as unknown as {
      eventName: string
      args: { signer?: string; prover?: string; message: string }
    }
    const address = (args.signer ?? args.prover)!
    if (eventName === 'PledgeSigned') {
      signatories.set(address, {
        address,
        block: hexToNumber(log.blockNumber),
        transactionHash: log.transactionHash,
        message: args.message,
        proofs: 0
      })
    } else if (eventName === 'PledgeRevoked') {
      signatories.delete(address)
    } else {
      const current = signatories.get(address)
      if (!current) continue
      current.proofs++
      if (args.message) current.message = args.message
    }
  }
  return [...signatories.values()].sort((a, b) => b.block - a.block)
}

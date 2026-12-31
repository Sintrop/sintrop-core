import { Abi } from 'viem'
import { deployedContracts } from '@renderer/data/apps'
import { readMany } from '@renderer/sinswap/sinswap'

const latest = (name: string): (typeof deployedContracts)[number] =>
  deployedContracts
    .filter((contract) => contract.name === name)
    .sort((a, b) => Number(b.version.slice(1)) - Number(a.version.slice(1)))[0]

export const rcContract = latest('RegenerationCredit')
const impactContract = latest('RegenerationCreditImpact')

const call = (
  contract: typeof rcContract,
  functionName: string,
  args: unknown[] = []
): { abi: Abi; address: string; functionName: string; args: unknown[] } => ({
  abi: contract.abi as Abi,
  address: contract.address,
  functionName,
  args
})

/** carbon in grams, area in square meters */
export interface Impact {
  carbon: bigint
  trees: bigint
  species: bigint
  area: bigint
}

export interface RcImpact {
  total: Impact
  /** the same units, with 18 decimals */
  perToken: Impact
  /** RC already burned for certificates */
  certified: bigint
}

export async function getRcImpact(): Promise<RcImpact> {
  const [carbon, trees, species, area, carbonPer, treesPer, speciesPer, areaPer, certified] =
    (await readMany([
      call(impactContract, 'totalCarbonImpact'),
      call(impactContract, 'totalTreesImpact'),
      call(impactContract, 'totalBiodiversityImpact'),
      call(impactContract, 'totalAreaImpact'),
      call(impactContract, 'carbonPerToken'),
      call(impactContract, 'treesPerToken'),
      call(impactContract, 'biodiversityPerToken'),
      call(impactContract, 'areaPerToken'),
      call(rcContract, 'totalCertified')
    ])) as bigint[]
  return {
    total: { carbon, trees, species, area },
    perToken: { carbon: carbonPer, trees: treesPer, species: speciesPer, area: areaPer },
    certified
  }
}

export async function getRcWallet(
  address: string
): Promise<{ balance: bigint; certificate: bigint }> {
  const [balance, certificate] = (await readMany([
    call(rcContract, 'balanceOf', [address]),
    call(rcContract, 'certificate', [address])
  ])) as bigint[]
  return { balance, certificate }
}

export const OFFSET_UNITS = ['rc', 'trees', 'carbon'] as const
export type OffsetUnit = (typeof OFFSET_UNITS)[number]

const ONE = 10n ** 18n
const GRAMS_PER_TONNE = 1_000_000n

/** RC (base units) that match an amount with 18 decimals of RC, trees or tonnes of CO₂. */
export function toRc(amount: bigint, unit: OffsetUnit, perToken: Impact): bigint | undefined {
  if (unit === 'rc') return amount
  const impact = unit === 'trees' ? amount : amount * GRAMS_PER_TONNE
  const rate = unit === 'trees' ? perToken.trees : perToken.carbon
  if (rate === 0n) return undefined
  // Rounded up, so the offset is never smaller than what was asked.
  return (impact * ONE + rate - 1n) / rate
}

/** Impact of an amount of RC, with 18 decimals. */
export const impactOf = (rc: bigint, perToken: bigint): bigint => (rc * perToken) / ONE

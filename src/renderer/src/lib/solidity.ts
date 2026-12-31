import { AbiParameter, getAddress, isAddress } from 'viem'
import { getCode } from '@renderer/explorer/lib/chain'

export const COMPILER_VERSION = '0.8.27'
export const EVM_VERSIONS = ['paris', 'london', 'berlin', 'istanbul']
/** Same settings as the Regeneration Credit contracts, so their bytecode can be verified. */
export const DEFAULT_SETTINGS = { optimizer: true, runs: 200, evmVersion: 'paris' }
/** EIP-170: deployed code above this size is rejected by the network. */
export const MAX_CODE_SIZE = 24_576

export interface CompileSettings {
  optimizer: boolean
  runs: number
  evmVersion: string
}

export interface CompilerMessage {
  severity: 'error' | 'warning' | 'info'
  formattedMessage: string
}

export interface CompiledContract {
  file: string
  name: string
  abi: readonly unknown[]
  bytecode: string
  deployedBytecode: string
  immutableReferences: Record<string, { start: number; length: number }[]>
  usesOpenZeppelin: boolean
  /** metadata JSON exactly as solc wrote it: its IPFS hash is embedded in the bytecode */
  metadata: string
}

export interface CompileResult {
  version: string
  messages: CompilerMessage[]
  contracts: CompiledContract[]
  /** every source read by the compiler, imports included (path => code) */
  sources: Record<string, string>
}

interface SolcOutput {
  errors?: CompilerMessage[]
  contracts?: Record<
    string,
    Record<
      string,
      {
        abi: readonly unknown[]
        metadata: string
        evm: {
          bytecode: { object: string }
          deployedBytecode: {
            object: string
            immutableReferences?: Record<string, { start: number; length: number }[]>
          }
        }
      }
    >
  >
}

export async function compile(
  sources: Record<string, string>,
  settings: CompileSettings,
  standardSettings?: Record<string, unknown>
): Promise<CompileResult> {
  const response = (await window.api.compileSolidity({ sources, settings, standardSettings })) as {
    output: SolcOutput
    version: string
    sources: Record<string, string>
  }
  const { output, version } = response
  const contracts: CompiledContract[] = []
  for (const [file, byName] of Object.entries(output.contracts ?? {})) {
    // only the given files; imported libraries are compiled but not offered for publishing
    if (sources[file] === undefined) continue
    for (const [name, contract] of Object.entries(byName)) {
      if (!contract.evm.bytecode.object) continue // interfaces and abstract contracts
      if (contract.abi.length === 0) continue // libraries with types only
      contracts.push({
        file,
        name,
        abi: contract.abi,
        bytecode: `0x${contract.evm.bytecode.object}`,
        deployedBytecode: `0x${contract.evm.deployedBytecode.object}`,
        immutableReferences: contract.evm.deployedBytecode.immutableReferences ?? {},
        usesOpenZeppelin: contract.metadata.includes('@openzeppelin/contracts/'),
        metadata: contract.metadata
      })
    }
  }
  return { version, messages: output.errors ?? [], contracts, sources: response.sources ?? sources }
}

export const codeSize = (hex: string): number => (hex.length - 2) / 2

/** Removes the CBOR metadata appended by solc (its length is in the last two bytes). */
function withoutMetadata(hex: string): string {
  const body = hex.replace(/^0x/, '')
  if (body.length < 4) return body
  const length = parseInt(body.slice(-4), 16)
  const cut = (length + 2) * 2
  return cut < body.length ? body.slice(0, body.length - cut) : body
}

/** Zeroes the immutable slots, which solc leaves empty in the compiled code. */
export function withoutImmutables(
  hex: string,
  references: CompiledContract['immutableReferences']
): string {
  const chars = hex.split('')
  for (const ranges of Object.values(references)) {
    for (const { start, length } of ranges) {
      for (let i = start * 2; i < (start + length) * 2; i++) chars[i] = '0'
    }
  }
  return chars.join('')
}

/**
 * Compares the code published at `address` with the compiled contract, ignoring the metadata hash
 * (it changes with comments and file names) and the immutable values set by the constructor.
 */
export async function verifyBytecode(
  address: string,
  contract: CompiledContract
): Promise<'match' | 'mismatch' | 'empty'> {
  const onChain = await getCode(address)
  if (!onChain || onChain === '0x') return 'empty'
  const published = withoutImmutables(withoutMetadata(onChain), contract.immutableReferences)
  const compiled = withoutImmutables(
    withoutMetadata(contract.deployedBytecode),
    contract.immutableReferences
  )
  return published === compiled ? 'match' : 'mismatch'
}

/** Reads a constructor argument typed as text into the value viem expects. */
export function parseArgument(param: AbiParameter, raw: string): unknown {
  return convert(
    param,
    param.type.endsWith(']') || param.type.startsWith('tuple') ? JSON.parse(raw) : raw
  )
}

function convert(param: AbiParameter, value: unknown): unknown {
  const array = param.type.match(/^(.*)\[\d*\]$/)
  if (array) {
    if (!Array.isArray(value)) throw new Error(`${param.name || param.type}: expected a list`)
    return value.map((item) => convert({ ...param, type: array[1] } as AbiParameter, item))
  }
  if (param.type === 'tuple') {
    const components = 'components' in param ? (param.components ?? []) : []
    const list = Array.isArray(value)
      ? value
      : components.map((c) => (value as Record<string, unknown>)[c.name ?? ''])
    return components.map((component, i) => convert(component, list[i]))
  }
  const text = String(value).trim()
  if (param.type === 'address') {
    if (!isAddress(text)) throw new Error(`${param.name || 'address'}: invalid address`)
    return getAddress(text)
  }
  if (param.type === 'bool') {
    if (text !== 'true' && text !== 'false')
      throw new Error(`${param.name || 'bool'}: use true or false`)
    return text === 'true'
  }
  if (/^u?int\d*$/.test(param.type)) {
    if (!/^-?\d+$/.test(text)) throw new Error(`${param.name || param.type}: use a whole number`)
    return BigInt(text)
  }
  if (param.type.startsWith('bytes')) {
    if (!/^0x[0-9a-fA-F]*$/.test(text))
      throw new Error(`${param.name || param.type}: use hex starting with 0x`)
    return text
  }
  return String(value)
}

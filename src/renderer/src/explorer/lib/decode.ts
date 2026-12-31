import {
  AbiEvent,
  AbiFunction,
  AbiParameter,
  decodeAbiParameters,
  parseAbi,
  toEventSelector,
  toFunctionSelector
} from 'viem'
import { deployedContracts } from '@renderer/data/apps'

export type ArgValue = string | bigint | boolean | number | null | DecodedArg[] | ArgValue[]

export interface DecodedArg {
  name: string
  type: string
  value: ArgValue
}

export interface DecodedCall {
  contract?: string
  name: string
  signature: string
  args: DecodedArg[]
}

export interface RawLog {
  address: string
  topics: string[]
  data: string
}

export interface TokenTransfer {
  token: string
  from: string
  to: string
  value: bigint
}

type AbiItem = { type: string; name?: string; inputs?: readonly AbiParameter[] }
type AbiError = { type: 'error'; name: string; inputs: readonly AbiParameter[] }

interface ContractIndex {
  name?: string
  functions: Map<string, AbiFunction>
  events: Map<string, AbiEvent>
}

function typeString(param: AbiParameter): string {
  if (!param.type.startsWith('tuple')) return param.type
  const components = 'components' in param ? (param.components ?? []) : []
  return `(${components.map(typeString).join(',')})${param.type.slice(5)}`
}

function signatureOf(item: { name: string; inputs: readonly AbiParameter[] }): string {
  return `${item.name}(${item.inputs.map(typeString).join(',')})`
}

function indexAbi(abi: readonly AbiItem[], name?: string): ContractIndex {
  const functions = new Map<string, AbiFunction>()
  const events = new Map<string, AbiEvent>()
  for (const item of abi) {
    try {
      if (item.type === 'function') {
        const fn = item as AbiFunction
        functions.set(toFunctionSelector(signatureOf(fn)), fn)
      }
      if (item.type === 'event') {
        const ev = item as AbiEvent
        events.set(toEventSelector(signatureOf(ev)), ev)
      }
    } catch {
      // skip items viem cannot read
    }
  }
  return { name, functions, events }
}

const generic = indexAbi(
  parseAbi([
    'event Transfer(address indexed from, address indexed to, uint256 value)',
    'event Approval(address indexed owner, address indexed spender, uint256 value)',
    'function transfer(address to, uint256 amount)',
    'function approve(address spender, uint256 amount)',
    'function transferFrom(address from, address to, uint256 amount)'
  ]) as readonly AbiItem[]
)

export const TRANSFER_TOPIC = toEventSelector('Transfer(address,address,uint256)')

const byAddress = new Map(
  deployedContracts.map((contract) => [
    contract.address.toLowerCase(),
    indexAbi(contract.abi as readonly AbiItem[], contract.name)
  ])
)

const errors = new Map<string, AbiError>()
for (const contract of deployedContracts) {
  for (const item of contract.abi as readonly AbiItem[]) {
    if (item.type !== 'error') continue
    const error = item as AbiError
    try {
      errors.set(toFunctionSelector(signatureOf(error)), error)
    } catch {
      // ignore
    }
  }
}

function normalize(param: AbiParameter, value: unknown): ArgValue {
  const arrayMatch = param.type.match(/^(.*)\[\d*\]$/)
  if (arrayMatch) {
    const child = { ...param, type: arrayMatch[1] } as AbiParameter
    return (value as unknown[]).map((item) => normalize(child, item))
  }
  if (param.type === 'tuple') {
    const components = 'components' in param ? (param.components ?? []) : []
    return toArgs(components, value)
  }
  if (
    typeof value === 'string' ||
    typeof value === 'bigint' ||
    typeof value === 'boolean' ||
    typeof value === 'number'
  ) {
    return value
  }
  return value == null ? null : String(value)
}

function toArgs(params: readonly AbiParameter[], values: unknown): DecodedArg[] {
  const list = values as Record<string | number, unknown>
  return params.map((param, i) => ({
    name: param.name || `#${i}`,
    type: typeString(param),
    value: normalize(param, Array.isArray(values) ? list[i] : (list[param.name ?? i] ?? list[i]))
  }))
}

function candidates(address?: string | null): ContractIndex[] {
  const known = address ? byAddress.get(address.toLowerCase()) : undefined
  return known ? [known, generic] : [generic]
}

export function contractName(address?: string | null): string | undefined {
  return address ? byAddress.get(address.toLowerCase())?.name : undefined
}

/** Decodes calldata with the target contract ABI, falling back to common ERC-20 calls. */
export function decodeCall(to: string | null | undefined, input: string): DecodedCall | null {
  if (!input || input.length < 10) return null
  const selector = input.slice(0, 10).toLowerCase()

  for (const index of candidates(to)) {
    const fn = index.functions.get(selector)
    if (!fn) continue
    try {
      const values = decodeAbiParameters(fn.inputs, `0x${input.slice(10)}`)
      return {
        contract: index.name,
        name: fn.name,
        signature: signatureOf(fn),
        args: toArgs(fn.inputs, values)
      }
    } catch {
      // try the next ABI
    }
  }
  return null
}

export function decodeLog(
  log: RawLog
): { contract?: string; name: string; args: DecodedArg[] } | null {
  const topic = log.topics[0]?.toLowerCase()
  if (!topic) return null

  for (const index of candidates(log.address)) {
    const event = index.events.get(topic)
    if (!event) continue
    try {
      let topicIndex = 1
      const indexed: Record<number, unknown> = {}
      const dataParams = event.inputs.filter((input) => !input.indexed)
      const dataValues = decodeAbiParameters(dataParams, log.data as `0x${string}`)
      let dataIndex = 0
      const values = event.inputs.map((input, i) => {
        if (input.indexed) {
          const raw = log.topics[topicIndex++] as `0x${string}`
          // dynamic indexed values are stored as their hash
          const dynamic =
            input.type === 'string' ||
            input.type === 'bytes' ||
            input.type.endsWith(']') ||
            input.type.startsWith('tuple')
          indexed[i] = dynamic ? raw : decodeAbiParameters([input], raw)[0]
          return indexed[i]
        }
        return dataValues[dataIndex++]
      })
      return { contract: index.name, name: event.name, args: toArgs(event.inputs, values) }
    } catch {
      // try the next ABI
    }
  }
  return null
}

/** ERC-20 transfers emitted in a list of logs (ERC-721 transfers have 4 topics and are skipped). */
export function extractTransfers(logs: RawLog[]): TokenTransfer[] {
  return logs
    .filter((log) => log.topics[0]?.toLowerCase() === TRANSFER_TOPIC && log.topics.length === 3)
    .map((log) => ({
      token: log.address,
      from: `0x${log.topics[1].slice(26)}`,
      to: `0x${log.topics[2].slice(26)}`,
      value: BigInt(log.data)
    }))
}

export function decodeCustomError(data: string): DecodedCall | null {
  const error = errors.get(data.slice(0, 10).toLowerCase())
  if (!error) return null
  try {
    const values = decodeAbiParameters(error.inputs, `0x${data.slice(10)}`)
    return { name: error.name, signature: signatureOf(error), args: toArgs(error.inputs, values) }
  } catch {
    return null
  }
}

const PANIC_CODES: Record<number, string> = {
  0x01: 'assert(false)',
  0x11: 'arithmetic overflow/underflow',
  0x12: 'division by zero',
  0x21: 'invalid enum value',
  0x22: 'invalid storage byte array',
  0x31: 'pop() on empty array',
  0x32: 'array index out of bounds',
  0x41: 'out of memory',
  0x51: 'call to uninitialized function'
}

export type DecodedRevert =
  | { kind: 'error'; message: string }
  | { kind: 'panic'; code: number; message: string }
  | { kind: 'custom'; selector: string; data: string }
  | { kind: 'empty' }

/** Decodes revert data without throwing, for any error shape. */
export function decodeRevert(output?: string | null): DecodedRevert {
  if (!output || output === '0x') return { kind: 'empty' }
  const selector = output.slice(0, 10).toLowerCase()
  const payload = `0x${output.slice(10)}` as `0x${string}`
  try {
    if (selector === '0x08c379a0') {
      const [message] = decodeAbiParameters([{ type: 'string' }], payload)
      return { kind: 'error', message: String(message) }
    }
    if (selector === '0x4e487b71') {
      const [code] = decodeAbiParameters([{ type: 'uint256' }], payload)
      const n = Number(code)
      return { kind: 'panic', code: n, message: PANIC_CODES[n] ?? `0x${n.toString(16)}` }
    }
  } catch {
    // fall through to a raw custom error
  }
  return { kind: 'custom', selector, data: output }
}

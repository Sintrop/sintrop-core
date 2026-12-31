import { getAddress, keccak256, stringToBytes } from 'viem'
import { getCode } from '@renderer/explorer/lib/chain'
import { AppContract, apps, hasLocalSources, loadSources } from '@renderer/data/apps'
import {
  compile,
  CompiledContract,
  COMPILER_VERSION,
  DEFAULT_SETTINGS,
  withoutImmutables
} from './solidity'

/**
 * Contract source code without a server of our own: solc appends to the bytecode the IPFS hash of
 * the contract metadata (ABI, compiler settings and the hash of every source file). Publishing the
 * metadata and the sources on IPFS lets anyone find them from the address alone, and compiling them
 * again proves they produce the code on the network.
 */

interface SolcMetadata {
  compiler: { version: string }
  language: string
  output: { abi: readonly unknown[] }
  settings: {
    compilationTarget: Record<string, string>
    evmVersion?: string
    optimizer?: { enabled?: boolean; runs?: number }
    libraries?: Record<string, string>
    [key: string]: unknown
  }
  sources: Record<string, { keccak256: string; urls?: string[]; content?: string }>
}

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

function base58(bytes: Uint8Array): string {
  const digits = [0]
  for (const byte of bytes) {
    let carry = byte
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i] << 8
      digits[i] = carry % 58
      carry = (carry / 58) | 0
    }
    while (carry > 0) {
      digits.push(carry % 58)
      carry = (carry / 58) | 0
    }
  }
  let out = ''
  for (let i = 0; i < bytes.length && bytes[i] === 0; i++) out += '1'
  for (let i = digits.length - 1; i >= 0; i--) out += BASE58[digits[i]]
  return out
}

function hexBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  return out
}

/** Decodes the small CBOR map solc writes: text keys with byte string or boolean values. */
function decodeCborMap(bytes: Uint8Array): Record<string, Uint8Array | boolean> {
  let pos = 0
  const length = (info: number): number => {
    if (info < 24) return info
    if (info === 24) return bytes[pos++]
    if (info === 25) {
      const value = (bytes[pos] << 8) | bytes[pos + 1]
      pos += 2
      return value
    }
    throw new Error('Unsupported CBOR length')
  }
  const head = bytes[pos++]
  if (head >> 5 !== 5) throw new Error('CBOR map expected')
  const entries = length(head & 31)
  const map: Record<string, Uint8Array | boolean> = {}
  for (let i = 0; i < entries; i++) {
    const keyHead = bytes[pos++]
    if (keyHead >> 5 !== 3) throw new Error('CBOR text key expected')
    const keyLength = length(keyHead & 31)
    const key = new TextDecoder().decode(bytes.slice(pos, pos + keyLength))
    pos += keyLength
    const valueHead = bytes[pos++]
    const major = valueHead >> 5
    if (major === 2 || major === 3) {
      const valueLength = length(valueHead & 31)
      map[key] = bytes.slice(pos, pos + valueLength)
      pos += valueLength
    } else if (valueHead === 0xf5 || valueHead === 0xf4) {
      map[key] = valueHead === 0xf5
    } else {
      throw new Error('Unsupported CBOR value')
    }
  }
  return map
}

/** IPFS hash of the metadata and solc version written at the end of the runtime code. */
export function readCodeMetadata(code: string): { cid?: string; solc?: string } {
  const body = code.replace(/^0x/, '').toLowerCase()
  if (body.length < 4) return {}
  const size = parseInt(body.slice(-4), 16)
  if (!size || (size + 2) * 2 > body.length) return {}
  try {
    const map = decodeCborMap(hexBytes(body.slice(body.length - (size + 2) * 2, body.length - 4)))
    const ipfs = map.ipfs
    const solc = map.solc
    return {
      cid:
        ipfs instanceof Uint8Array && ipfs.length === 34 && ipfs[0] === 0x12 && ipfs[1] === 0x20
          ? base58(ipfs)
          : undefined,
      solc: solc instanceof Uint8Array && solc.length === 3 ? solc.join('.') : undefined
    }
  } catch {
    return {}
  }
}

/** Files already uploaded or read in this session, so a new contract opens without the gateway. */
const ipfsCache = new Map<string, string>()

/**
 * Same parameters solc uses to compute the hashes it embeds (CIDv0, 256 KiB chunks), so the hash
 * returned by the node matches the one in the metadata.
 */
const ADD_PARAMS = 'pin=true&cid-version=0&raw-leaves=false&chunker=size-262144'

async function ipfsAdd(apiUrl: string, content: string): Promise<string> {
  const text = await ipfsRequest(() =>
    window.api.ipfsAdd({ apiUrl, data: content, query: ADD_PARAMS })
  )
  const lines = text.trim().split('\n')
  const hash = (JSON.parse(lines[lines.length - 1]) as { Hash: string }).Hash
  ipfsCache.set(hash, content)
  return hash
}

/** Errors of the main process arrive wrapped by Electron: keep only the message of the node. */
async function ipfsRequest<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
  }
}

async function ipfsGet(gatewayUrl: string, cid: string): Promise<string> {
  const cached = ipfsCache.get(cid)
  if (cached !== undefined) return cached
  const response = await fetch(`${gatewayUrl}/ipfs/${cid}`, { signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`IPFS ${response.status}`)
  const text = await response.text()
  ipfsCache.set(cid, text)
  return text
}

const ipfsUrl = (urls?: string[]): string | undefined =>
  urls?.find((url) => url.startsWith('dweb:/ipfs/'))?.slice('dweb:/ipfs/'.length)

const sameKeccak = (content: string, hash: string): boolean =>
  keccak256(stringToBytes(content)).toLowerCase() === hash.toLowerCase()

export interface IpfsPublication {
  /** IPFS hash of the metadata, the one embedded in the bytecode */
  cid: string
  /** files whose hash on the node differs from the one in the metadata */
  problems: string[]
}

/** Uploads the metadata and every source of a compiled contract to IPFS. */
export async function publishSources(
  contract: CompiledContract,
  sources: Record<string, string>,
  apiUrl: string
): Promise<IpfsPublication> {
  const metadata = JSON.parse(contract.metadata) as SolcMetadata
  const problems: string[] = []
  for (const [path, info] of Object.entries(metadata.sources)) {
    if (info.content !== undefined) continue // the source is inside the metadata
    const content = sources[path]
    if (content === undefined) {
      problems.push(path)
      continue
    }
    const expected = ipfsUrl(info.urls)
    const cid = await ipfsAdd(apiUrl, content)
    if (expected && cid !== expected) problems.push(path)
  }
  const expected = readCodeMetadata(contract.deployedBytecode).cid
  const cid = await ipfsAdd(apiUrl, contract.metadata)
  if (expected && cid !== expected) problems.push('metadata.json')
  return { cid: expected ?? cid, problems }
}

/**
 * Keeps the metadata and sources of a contract in this session only, so whoever published it can
 * open it even when IPFS was unreachable. Nothing is sent anywhere.
 */
export function keepLocally(contract: CompiledContract, sources: Record<string, string>): void {
  const metadata = JSON.parse(contract.metadata) as SolcMetadata
  for (const [path, info] of Object.entries(metadata.sources)) {
    const cid = ipfsUrl(info.urls)
    if (cid && sources[path] !== undefined) ipfsCache.set(cid, sources[path])
  }
  const cid = readCodeMetadata(contract.deployedBytecode).cid
  if (cid) ipfsCache.set(cid, contract.metadata)
}

/**
 * verified: the sources on IPFS compile to the code on the network.
 * mismatch: the sources compile to a different code (or do not compile).
 * checkFailed: the app could not run the compiler to check the code.
 * otherCompiler: published with a compiler other than the one in the app, so not checked.
 * unavailable: the metadata or some source could not be read from IPFS.
 * noMetadata: the code has no metadata hash, so its sources cannot be found by the address.
 */
export type SourceStatus =
  | 'verified'
  | 'mismatch'
  | 'checkFailed'
  | 'otherCompiler'
  | 'unavailable'
  | 'noMetadata'

export interface ContractInfo {
  address: string
  /** no code at the address */
  empty: boolean
  /** contract of an app verified by Sintrop (deployments/mainnet/apps.json) */
  app?: { slug: string; name: string; contract: AppContract }
  status?: SourceStatus
  name?: string
  file?: string
  abi?: readonly unknown[]
  /** path => source code, the contract file first */
  sources?: Record<string, string>
  compiler?: string
  settings?: { optimizer: boolean; runs: number; evmVersion?: string }
  metadataCid?: string
}

function findApp(address: string): ContractInfo['app'] {
  const target = address.toLowerCase()
  for (const app of apps) {
    const contract = app.contracts.find((item) => item.address.toLowerCase() === target)
    if (contract) return { slug: app.slug, name: app.name, contract }
  }
  return undefined
}

/** Settings recorded in the metadata, as solc expects them in a Standard JSON input. */
function standardSettings(settings: SolcMetadata['settings']): Record<string, unknown> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { compilationTarget, libraries, ...rest } = settings
  const out: Record<string, unknown> = { ...rest }
  if (libraries && Object.keys(libraries).length > 0) {
    const byFile: Record<string, Record<string, string>> = {}
    for (const [key, address] of Object.entries(libraries)) {
      const split = key.lastIndexOf(':')
      const file = key.slice(0, split)
      byFile[file] = { ...byFile[file], [key.slice(split + 1)]: address }
    }
    out.libraries = byFile
  }
  return out
}

/** Everything the app can learn about the contract at `address`, from the network and IPFS. */
export async function readContract(address: string, gatewayUrl: string): Promise<ContractInfo> {
  const checksum = getAddress(address)
  const code = await getCode(checksum)
  if (!code || code === '0x') return { address: checksum, empty: true }

  const app = findApp(checksum)
  if (app) {
    const { contract } = app
    return {
      address: checksum,
      empty: false,
      app,
      name: contract.name,
      abi: contract.abi,
      // sources kept in the deployment folder ship with the app
      sources: hasLocalSources(contract) ? await loadSources(contract) : undefined,
      file: contract.sourceFile,
      compiler: contract.compiler,
      settings: contract.settings
    }
  }

  const { cid } = readCodeMetadata(code)
  if (!cid) return { address: checksum, empty: false, status: 'noMetadata' }

  let metadata: SolcMetadata
  try {
    metadata = JSON.parse(await ipfsGet(gatewayUrl, cid)) as SolcMetadata
  } catch {
    return { address: checksum, empty: false, status: 'unavailable', metadataCid: cid }
  }

  const [file, name] = Object.entries(metadata.settings.compilationTarget)[0] ?? []
  const base: ContractInfo = {
    address: checksum,
    empty: false,
    name,
    file,
    abi: metadata.output.abi,
    compiler: metadata.compiler.version,
    settings: {
      optimizer: !!metadata.settings.optimizer?.enabled,
      runs: metadata.settings.optimizer?.runs ?? 200,
      evmVersion: metadata.settings.evmVersion
    },
    metadataCid: cid
  }

  // sources whose content matches the hash recorded in the metadata
  const sources: Record<string, string> = {}
  const missing: string[] = []
  await Promise.all(
    Object.entries(metadata.sources).map(async ([path, info]) => {
      try {
        const sourceCid = ipfsUrl(info.urls)
        const content =
          info.content ?? (sourceCid ? await ipfsGet(gatewayUrl, sourceCid) : undefined)
        if (content !== undefined && sameKeccak(content, info.keccak256)) sources[path] = content
        else missing.push(path)
      } catch {
        missing.push(path)
      }
    })
  )
  // the contract file first, then its imports in the metadata order
  const ordered = (all: Record<string, string>): Record<string, string> =>
    Object.fromEntries(
      Object.keys(metadata.sources)
        .sort((a, b) => Number(b === file) - Number(a === file))
        .filter((path) => all[path] !== undefined)
        .map((path) => [path, all[path]])
    )

  if (
    metadata.language !== 'Solidity' ||
    !metadata.compiler.version.startsWith(`${COMPILER_VERSION}+`)
  ) {
    return { ...base, status: 'otherCompiler', sources: ordered(sources) }
  }
  // OpenZeppelin files that were not published are read from the copy bundled with the app; the
  // comparison below still proves they are the same files
  if (missing.some((path) => !path.startsWith('@openzeppelin/contracts/'))) {
    return { ...base, status: 'unavailable', sources: ordered(sources) }
  }

  try {
    const result = await compile(sources, DEFAULT_SETTINGS, standardSettings(metadata.settings))
    const compiled = result.contracts.find((item) => item.file === file && item.name === name)
    const all = ordered(result.sources)
    if (!compiled) return { ...base, status: 'mismatch', sources: all }
    const published = withoutImmutables(
      code.replace(/^0x/, '').toLowerCase(),
      compiled.immutableReferences
    )
    const expected = withoutImmutables(
      compiled.deployedBytecode.replace(/^0x/, '').toLowerCase(),
      compiled.immutableReferences
    )
    return { ...base, status: published === expected ? 'verified' : 'mismatch', sources: all }
  } catch {
    return { ...base, status: 'checkFailed', sources: ordered(sources) }
  }
}

export interface PublishedContract {
  address: string
  name: string
  publishedAt: string
}

const PUBLISHED_KEY = 'publishedContracts'

/** Contracts published from this computer (kept only in this app, never sent anywhere). */
export function publishedContracts(): PublishedContract[] {
  try {
    return JSON.parse(localStorage.getItem(PUBLISHED_KEY) ?? '[]') as PublishedContract[]
  } catch {
    return []
  }
}

export function rememberPublished(contract: PublishedContract): void {
  const list = publishedContracts().filter(
    (item) => item.address.toLowerCase() !== contract.address.toLowerCase()
  )
  try {
    localStorage.setItem(PUBLISHED_KEY, JSON.stringify([contract, ...list]))
  } catch {
    // the contract stays reachable by its address
  }
}

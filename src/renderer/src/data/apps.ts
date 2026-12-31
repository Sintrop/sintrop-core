import appsMetadata from '../../../../deployments/mainnet/apps.json'
import { ContractListProps } from '@renderer/types/contract'

const REPOSITORY_URL = 'https://github.com/Sintrop/sintrop-core/blob/main/deployments/mainnet'

interface BuildInfo {
  compiler?: string
  settings?: { optimizer: boolean; runs: number; evmVersion?: string }
}

interface SingleDeployment extends BuildInfo {
  name: string
  version: string
  address: string
  deployedAt: string | null
  blockNumber?: number
  source: string | null
  abi: ContractListProps['abi']
}

interface MultiDeployment extends BuildInfo {
  name: string
  version: string
  deployedAt: string | null
  source: string
  contracts: Record<string, { address: string; abi: ContractListProps['abi'] }>
}

type Deployment = SingleDeployment | MultiDeployment

const deploymentFiles = import.meta.glob<Deployment>(
  '../../../../deployments/mainnet/*/*/deployment.json',
  { eager: true, import: 'default' }
)

const deployments: Record<string, Deployment> = Object.fromEntries(
  Object.entries(deploymentFiles).map(([path, deployment]) => {
    const [contractName, version] = path.split('/').slice(-3, -1)
    return [`${contractName}/${version}`, deployment]
  })
)

/**
 * Source files kept with each deployment (deployments/mainnet/<Contract>/<version>/), loaded only
 * when someone opens them: <Contract>/<version> => path inside the folder => loader.
 */
const sourceLoaders: Record<string, Record<string, () => Promise<string>>> = {}
for (const [path, load] of Object.entries(
  import.meta.glob<string>('../../../../deployments/mainnet/*/*/**/*.sol', {
    query: '?raw',
    import: 'default'
  })
)) {
  const [contractName, version, ...file] = path.split('/deployments/mainnet/')[1].split('/')
  const reference = `${contractName}/${version}`
  sourceLoaders[reference] = { ...sourceLoaders[reference], [file.join('/')]: load }
}

export interface AppContract extends ContractListProps {
  version: string
  deployedAt: string | null
  sourceUrl: string | null
  /** block of the deployment, where its events start */
  blockNumber?: number
  /** <Contract>/<version> of its deployment folder */
  deployment?: string
  /** source file of the contract, when the deployment folder keeps its sources */
  sourceFile?: string
  compiler?: string
  settings?: BuildInfo['settings']
}

/** Whether the sources of `contract` ship with the app, so they can be read without leaving it. */
export function hasLocalSources(contract: AppContract): boolean {
  return !!contract.deployment && !!contract.sourceFile && !!sourceLoaders[contract.deployment]
}

const IMPORT = /import\s+(?:[^'"]*?\sfrom\s+)?["']([^"']+)["']/g

/** Path of an import written in `from`, inside the deployment folder. */
function resolveImport(from: string, target: string): string {
  if (!target.startsWith('.')) return target
  const parts = from.split('/').slice(0, -1)
  for (const part of target.split('/')) {
    if (part === '..') parts.pop()
    else if (part !== '.') parts.push(part)
  }
  return parts.join('/')
}

/**
 * Source files of `contract`: its own file first, then only the files it imports, directly or
 * through other files (a deployment folder can hold the sources of many contracts).
 */
export async function loadSources(contract: AppContract): Promise<Record<string, string>> {
  const loaders = (contract.deployment && sourceLoaders[contract.deployment]) || {}
  const files: Record<string, string> = {}
  const queue = contract.sourceFile ? [contract.sourceFile] : Object.keys(loaders)
  while (queue.length > 0) {
    const path = queue.shift()!
    if (files[path] !== undefined || !loaders[path]) continue
    files[path] = await loaders[path]()
    for (const match of files[path].matchAll(IMPORT)) queue.push(resolveImport(path, match[1]))
  }
  const paths = Object.keys(files).sort(
    (a, b) =>
      Number(b === contract.sourceFile) - Number(a === contract.sourceFile) || a.localeCompare(b)
  )
  return Object.fromEntries(paths.map((path) => [path, files[path]]))
}

export interface ImpactApp {
  slug: string
  name: string
  description: { en: string; pt: string }
  icon: string
  website: string | null
  repository: string
  contracts: AppContract[]
}

function sourceUrl(deployment: Deployment): string | null {
  if (!deployment.source) return null
  if (deployment.source.startsWith('http')) return deployment.source

  return `${REPOSITORY_URL}/${deployment.name}/${deployment.version}/${deployment.source}`
}

function contractsOf(reference: string): AppContract[] {
  const deployment = deployments[reference]
  if (!deployment) return []

  const local = !!deployment.source && !deployment.source.startsWith('http')
  const common = {
    version: deployment.version,
    deployedAt: deployment.deployedAt,
    sourceUrl: sourceUrl(deployment),
    deployment: reference,
    sourceFile: local ? (deployment.source ?? undefined) : undefined,
    compiler: deployment.compiler,
    settings: deployment.settings
  }

  if ('contracts' in deployment) {
    // The contract named after the deployment (the token, for the protocol) comes first.
    // Each contract of the folder lives in contracts/<Name>.sol when its sources are kept there.
    const loaders = sourceLoaders[reference] ?? {}
    return Object.entries(deployment.contracts)
      .sort(([a], [b]) => Number(b === deployment.name) - Number(a === deployment.name))
      .map(([name, contract]) => ({
        name,
        address: contract.address,
        abi: contract.abi,
        ...common,
        sourceFile: loaders[`contracts/${name}.sol`] ? `contracts/${name}.sol` : undefined
      }))
  }

  return [
    {
      name: deployment.name,
      address: deployment.address,
      abi: deployment.abi,
      blockNumber: deployment.blockNumber,
      ...common
    }
  ]
}

/** Every contract published on the network, including versions no longer listed as apps. */
export const deployedContracts: AppContract[] = Object.keys(deployments).flatMap(contractsOf)

export const apps: ImpactApp[] = appsMetadata.map((app) => ({
  ...app,
  contracts: app.deployments.flatMap(contractsOf)
}))

export const verifiedContractsCount = apps.reduce((total, app) => total + app.contracts.length, 0)

export function getApp(slug: string | undefined): ImpactApp | undefined {
  return apps.find((app) => app.slug === slug)
}

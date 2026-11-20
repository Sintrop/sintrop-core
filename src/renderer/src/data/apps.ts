import appsMetadata from '../../../../deployments/mainnet/apps.json'
import { ContractListProps } from '@renderer/types/contract'

const REPOSITORY_URL = 'https://github.com/Sintrop/sintrop-core/blob/main/deployments/mainnet'

interface SingleDeployment {
  name: string
  version: string
  address: string
  deployedAt: string | null
  source: string | null
  abi: ContractListProps['abi']
}

interface MultiDeployment {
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

export interface AppContract extends ContractListProps {
  version: string
  deployedAt: string | null
  sourceUrl: string | null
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

  const common = {
    version: deployment.version,
    deployedAt: deployment.deployedAt,
    sourceUrl: sourceUrl(deployment)
  }

  if ('contracts' in deployment) {
    // The contract named after the deployment (the token, for the protocol) comes first.
    return Object.entries(deployment.contracts)
      .sort(([a], [b]) => Number(b === deployment.name) - Number(a === deployment.name))
      .map(([name, contract]) => ({
        name,
        address: contract.address,
        abi: contract.abi,
        ...common
      }))
  }

  return [{ name: deployment.name, address: deployment.address, abi: deployment.abi, ...common }]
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

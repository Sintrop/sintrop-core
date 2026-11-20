import FreeEducationCenter from '../../../../deployments/mainnet/FreeEducationCenter/v1/deployment.json'
import GlobalPlantCatalog from '../../../../deployments/mainnet/GlobalPlantCatalog/v1/deployment.json'
import WhitepaperCenter from '../../../../deployments/mainnet/WhitepaperCenter/v1/deployment.json'
import HumansPeaceTreaty from '../../../../deployments/mainnet/HumansPeaceTreaty/v1/deployment.json'
import RegenerationCredit from '../../../../deployments/mainnet/RegenerationCredit/v1/deployment.json'
import { ContractListProps } from '@renderer/types/contract'

interface ImpactAppListItem {
  id: number
  name: string
  mainnet: boolean
  contracts: ContractListProps[]
}

export const impactAppsList: ImpactAppListItem[] = [
  {
    id: 1,
    name: 'Education Center',
    mainnet: true,
    contracts: [
      {
        name: 'Education Center',
        abi: FreeEducationCenter.abi,
        address: FreeEducationCenter.address
      }
    ]
  },
  {
    id: 2,
    name: 'Whitepaper center',
    mainnet: true,
    contracts: [
      { name: 'Whitepaper center', abi: WhitepaperCenter.abi, address: WhitepaperCenter.address }
    ]
  },
  {
    id: 3,
    name: 'Global Plant Catalog',
    mainnet: true,
    contracts: [
      {
        name: 'Global Plant Catalog',
        abi: GlobalPlantCatalog.abi,
        address: GlobalPlantCatalog.address
      }
    ]
  },
  {
    id: 4,
    name: 'Humans Peace Treaty',
    mainnet: true,
    contracts: [
      {
        name: 'Humans Peace Treaty',
        abi: HumansPeaceTreaty.abi,
        address: HumansPeaceTreaty.address
      }
    ]
  },
  {
    id: 5,
    name: 'Regeneration Credit',
    mainnet: true,
    contracts: Object.entries(RegenerationCredit.contracts).map(([name, contract]) => ({
      name,
      abi: contract.abi,
      address: contract.address
    }))
  }
]

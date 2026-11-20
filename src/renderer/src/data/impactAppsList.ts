import FreeEducationCenter from '../../../../deployments/mainnet/FreeEducationCenter/v1/deployment.json'
import GlobalPlantCatalog from '../../../../deployments/mainnet/GlobalPlantCatalog/v1/deployment.json'
import HumansPeaceTreaty from '../../../../deployments/mainnet/HumansPeaceTreaty/v1/deployment.json'
import RegenerationCredit from '../../../../deployments/mainnet/RegenerationCredit/v1/deployment.json'
import { ContractListProps } from '@renderer/types/contract'

interface ImpactAppListItem {
  id: number
  name: string
  contracts: ContractListProps[]
}

export const impactAppsList: ImpactAppListItem[] = [
  {
    id: 1,
    name: 'Education Center',
    contracts: [
      {
        name: 'Education Center',
        abi: FreeEducationCenter.abi,
        address: FreeEducationCenter.address
      }
    ]
  },
  {
    id: 3,
    name: 'Global Plant Catalog',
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
    contracts: Object.entries(RegenerationCredit.contracts).map(([name, contract]) => ({
      name,
      abi: contract.abi,
      address: contract.address
    }))
  }
]

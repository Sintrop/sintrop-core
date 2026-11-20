import SequoiaAppStore from '../../../deployments/sequoia/SintropAppStore/v1/deployment.json'
import AppStore from '../../../deployments/mainnet/SintropAppStore/v1/deployment.json'

export const APP_STORE_ADDRESS = AppStore.address as `0x${string}`
export const SEQUOIA_APP_STORE_ADDRESS = SequoiaAppStore.address as `0x${string}`

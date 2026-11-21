import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      compileSolidity: (request: unknown) => Promise<unknown>
      saveDeployment: (files: unknown) => Promise<string | null>
    }
  }
}

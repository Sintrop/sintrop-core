import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      compileSolidity: (request: unknown) => Promise<unknown>
      saveDeployment: (files: unknown) => Promise<string | null>
      ipfsAdd: (request: {
        apiUrl: string
        data: string | Uint8Array
        query: string
      }) => Promise<string>
      ipfsVersion: (apiUrl: string) => Promise<string>
    }
  }
}

import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// APIs of the main process used by the renderer
const api = {
  /** Compiles Solidity sources with the bundled solc 0.8.27. */
  compileSolidity: (request: unknown): Promise<unknown> =>
    ipcRenderer.invoke('solidity:compile', request),
  /** Asks for a folder and writes a deployment folder there. Resolves with its path, or null. */
  saveDeployment: (files: unknown): Promise<string | null> =>
    ipcRenderer.invoke('deployment:save', files),
  /** Adds a file through the IPFS API. Resolves with the response text of the node. */
  ipfsAdd: (request: {
    apiUrl: string
    data: string | Uint8Array
    query: string
  }): Promise<string> => ipcRenderer.invoke('ipfs:add', request),
  /** Version of the IPFS node at apiUrl. */
  ipfsVersion: (apiUrl: string): Promise<string> => ipcRenderer.invoke('ipfs:version', apiUrl)
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}

/* eslint-disable @typescript-eslint/ban-ts-comment */
import { app, shell, BrowserWindow, ipcMain, dialog, session } from 'electron'
import {
  pickOneKeyBluetoothDevice,
  setupHardwareWalletPermissions
} from '@sintrop/hardware-wallet/electron'
import { compileSolidity, CompileRequest, DeploymentFiles, writeDeployment } from './compiler'
import { ipfsAdd, IpfsAddRequest, ipfsVersion } from './ipfs'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
//@ts-ignore
import icon from '../../resources/icon.png?asset'

function createWindow(): void {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Chromium's Bluetooth scan has no picker in Electron: take the OneKey it finds, or keep scanning.
  let bluetoothScan: ReturnType<typeof setTimeout> | undefined
  mainWindow.webContents.on('select-bluetooth-device', (event, devices, callback) => {
    event.preventDefault()
    const deviceId = pickOneKeyBluetoothDevice(devices)
    if (deviceId) {
      clearTimeout(bluetoothScan)
      bluetoothScan = undefined
      callback(deviceId)
    } else if (!bluetoothScan) {
      // give up after 30 s, so the request does not hang when no OneKey is near
      bluetoothScan = setTimeout(() => {
        bluetoothScan = undefined
        callback('')
      }, 30_000)
    }
  })

  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  // Same id as the appId of the installer, so Windows shows the app icon in the taskbar.
  // The Microsoft Store package brings its own id.
  if (!process.windowsStore) electronApp.setAppUserModelId('com.sintropcore')

  // In development macOS shows the Electron icon; the packaged app uses build/icon.icns.
  if (is.dev) app.dock?.setIcon(icon)

  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  const appOrigins = ['file://']
  if (is.dev && process.env['ELECTRON_RENDERER_URL'])
    appOrigins.push(new URL(process.env['ELECTRON_RENDERER_URL']).origin)
  setupHardwareWalletPermissions(session.defaultSession, { appOrigins })

  ipcMain.handle('solidity:compile', (_, request: CompileRequest) => compileSolidity(request))
  ipcMain.handle('ipfs:add', (_, request: IpfsAddRequest) => ipfsAdd(request))
  ipcMain.handle('ipfs:version', (_, apiUrl: string) => ipfsVersion(apiUrl))

  ipcMain.handle('deployment:save', async (event, files: Omit<DeploymentFiles, 'folder'>) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const options = {
      title: 'deployments/mainnet',
      properties: ['openDirectory', 'createDirectory'] as const
    }
    const result = window
      ? await dialog.showOpenDialog(window, { ...options, properties: [...options.properties] })
      : await dialog.showOpenDialog({ ...options, properties: [...options.properties] })
    if (result.canceled || !result.filePaths[0]) return null
    return writeDeployment({ ...files, folder: result.filePaths[0] })
  })

  createWindow()

  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and require them here.

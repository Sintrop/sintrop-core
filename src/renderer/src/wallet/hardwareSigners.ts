import {
  createOneKeySigner,
  type HardwareDeviceChoice,
  type HardwareSigner,
  type OneKeySdkLike
} from '@sintrop/hardware-wallet'

// The OneKey SDK loads only when a hardware wallet is chosen, not when the app starts.
let oneKeySdk: OneKeySdkLike | undefined
let oneKeyLoading: Promise<OneKeySdkLike> | undefined
function loadOneKey(): Promise<OneKeySdkLike> {
  oneKeyLoading ??= (async (): Promise<OneKeySdkLike> => {
    // The OneKey SDK expects Node's Buffer, which browsers do not have.
    const { Buffer } = await import('buffer')
    const scope = globalThis as { Buffer?: unknown }
    scope.Buffer ??= Buffer
    const module = await import('@onekeyfe/hd-common-connect-sdk')
    oneKeySdk = module.default as unknown as OneKeySdkLike
    return oneKeySdk
  })()
  return oneKeyLoading
}

const oneKey: OneKeySdkLike = {
  init: async (settings) => (await loadOneKey()).init(settings),
  searchDevices: async () => (await loadOneKey()).searchDevices(),
  evmGetAddress: async (connectId, deviceId, params) =>
    (await loadOneKey()).evmGetAddress(connectId, deviceId, params),
  evmSignTransaction: async (connectId, deviceId, params) =>
    (await loadOneKey()).evmSignTransaction(connectId, deviceId, params),
  // init() has already loaded the SDK when the adapter registers its listener or answers a prompt.
  on: (event, listener) => oneKeySdk?.on(event, listener),
  uiResponse: (response) => oneKeySdk?.uiResponse(response),
  dispose: () => oneKeySdk?.dispose?.()
}

const signers = new Map<string, HardwareSigner>()

/** One signer per connection (USB or Bluetooth), reused, so the SDK starts once for each. */
export function createSigner(choice: HardwareDeviceChoice): HardwareSigner {
  const key = `${choice.vendor}:${choice.transport ?? ''}`
  let signer = signers.get(key)
  if (!signer) {
    signer = createOneKeySigner(oneKey, {
      transport: choice.transport === 'bluetooth' ? 'bluetooth' : 'usb'
    })
    signers.set(key, signer)
  }
  return signer
}

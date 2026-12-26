import { useSyncExternalStore } from 'react'
import type { HardwareDeviceChoice, HardwareSession } from '@sintrop/hardware-wallet'

/**
 * State of the wallet chooser shared by every "connect" button and by the hardware wallet
 * connector: the person first picks a wallet, and for a hardware wallet then picks the account.
 */
export type ChooserState =
  | { step: 'closed' }
  | { step: 'choose' }
  | {
      step: 'accounts'
      choice: HardwareDeviceChoice
      resolve: (session: HardwareSession) => void
      reject: (error: Error) => void
    }

let state: ChooserState = { step: 'closed' }
let pendingChoice: HardwareDeviceChoice | undefined
const listeners = new Set<() => void>()

function set(next: ChooserState): void {
  state = next
  listeners.forEach((listener) => listener())
}

export function useChooserState(): ChooserState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state
  )
}

export function openWalletChooser(): void {
  set({ step: 'choose' })
}

export function closeWalletChooser(): void {
  if (state.step === 'accounts') state.reject(new Error('Cancelled'))
  pendingChoice = undefined
  set({ step: 'closed' })
}

/** Remembers which device was picked, for the connector's chooseSession that follows. */
export function setPendingChoice(choice: HardwareDeviceChoice): void {
  pendingChoice = choice
}

/** Called by the hardware wallet connector: shows the account step and waits for the pick. */
export function chooseHardwareSession(): Promise<HardwareSession> {
  const choice = pendingChoice
  if (!choice) return Promise.reject(new Error('No hardware wallet was chosen'))
  return new Promise<HardwareSession>((resolve, reject) => {
    set({
      step: 'accounts',
      choice,
      resolve: (session) => {
        pendingChoice = undefined
        set({ step: 'closed' })
        resolve(session)
      },
      reject: (error) => {
        pendingChoice = undefined
        set({ step: 'closed' })
        reject(error)
      }
    })
  })
}

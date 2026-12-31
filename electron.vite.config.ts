/* eslint-disable @typescript-eslint/ban-ts-comment */
import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
//@ts-ignore
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {
    // bundled, so only the Electron rules of the hardware wallet module end up in the main process
    plugins: [externalizeDepsPlugin({ exclude: ['@sintrop/hardware-wallet'] })]
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [react(), tailwindcss()]
  }
})

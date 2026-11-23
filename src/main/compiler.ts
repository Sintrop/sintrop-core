import { Worker } from 'worker_threads'
import { dirname, join } from 'path'
import { mkdirSync, writeFileSync } from 'fs'

export interface CompileSettings {
  optimizer: boolean
  runs: number
  evmVersion: string
}

export interface CompileRequest {
  /** source path => source code */
  sources: Record<string, string>
  settings: CompileSettings
  /**
   * Standard JSON settings used instead of `settings`, to compile again a published contract with
   * the exact settings recorded in its metadata.
   */
  standardSettings?: Record<string, unknown>
}

/** solc 0.8.27 and OpenZeppelin 5.4.0 ship with the app (worker threads read them inside app.asar too). */
const solcPath = require.resolve('solc')
const openZeppelinRoot = dirname(require.resolve('@openzeppelin/contracts/package.json'))

/**
 * Runs in a worker thread so a long compilation never freezes the window.
 * Imports are resolved from the uploaded files (by path, then by file name, so files can be sent
 * without their folders) and from the bundled OpenZeppelin contracts.
 */
const WORKER = `
const { parentPort, workerData } = require('worker_threads')
const fs = require('fs')
const path = require('path')
const solc = require(workerData.solcPath)
const { sources, settings, standardSettings } = workerData.request

const byName = new Map()
for (const file of Object.keys(sources)) byName.set(path.posix.basename(file), file)

// every file read through an import, so the full source set can be published with the contract
const imported = {}

function resolve(importPath) {
  if (sources[importPath] !== undefined) return sources[importPath]
  if (importPath.startsWith('@openzeppelin/contracts/')) {
    const file = path.join(workerData.openZeppelinRoot, importPath.slice('@openzeppelin/contracts/'.length))
    if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8')
  }
  const match = byName.get(path.posix.basename(importPath))
  if (match) return sources[match]
  return undefined
}

function findImports(importPath) {
  const contents = resolve(importPath)
  if (contents === undefined) return { error: 'File not found: ' + importPath }
  imported[importPath] = contents
  return { contents }
}

const input = {
  language: 'Solidity',
  sources: Object.fromEntries(Object.entries(sources).map(([file, content]) => [file, { content }])),
  settings: {
    ...(standardSettings ?? {
      optimizer: { enabled: settings.optimizer, runs: settings.runs },
      evmVersion: settings.evmVersion
    }),
    outputSelection: {
      '*': {
        '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object', 'evm.deployedBytecode.immutableReferences', 'metadata']
      }
    }
  }
}

const output = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }))
parentPort.postMessage({ output, version: solc.version(), sources: { ...sources, ...imported } })
`

export function compileSolidity(request: CompileRequest): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER, {
      eval: true,
      workerData: { request, solcPath, openZeppelinRoot }
    })
    worker.once('message', (message) => {
      resolve(message)
      worker.terminate()
    })
    worker.once('error', reject)
  })
}

export interface DeploymentFiles {
  folder: string
  name: string
  version: string
  deployment: Record<string, unknown>
  /** source path => source code */
  sources: Record<string, string>
}

/** Writes <folder>/<name>/<version>/deployment.json and the sources, ready for a Pull Request. */
export function writeDeployment(files: DeploymentFiles): string {
  const dir = join(files.folder, files.name, files.version)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'deployment.json'), `${JSON.stringify(files.deployment, null, 2)}\n`)
  for (const [file, content] of Object.entries(files.sources)) {
    const target = join(dir, file.replace(/^(\.\.\/|\/)+/, ''))
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
  return dir
}

export type NodeOs = 'windows' | 'ubuntu' | 'macos'

export const GO_SINTROP_RELEASES_URL = 'https://github.com/Sintrop/go-sintrop/releases/latest'
export const SINTROP_TUTORIALS_URL = 'https://www.sintrop.com/tutorials'

/** Release file per system (go-sintrop publishes geth alone, plus an "alltools" bundle). */
const ASSET_PREFIX: Record<NodeOs, string> = {
  windows: 'go-sintrop-win64-',
  ubuntu: 'go-sintrop-linux-',
  macos: 'go-sintrop-osx-arm64-'
}

/** Name of the release file of a version, used while the release list is not loaded. */
export const releaseFileName = (os: NodeOs, tag = 'vX.Y.Z'): string =>
  `${ASSET_PREFIX[os]}${tag}.zip`

export interface ReleaseAsset {
  name: string
  browser_download_url: string
}

export function pickReleaseAsset(assets: ReleaseAsset[], os: NodeOs): ReleaseAsset | undefined {
  return assets.find(
    (asset) => asset.name.startsWith(ASSET_PREFIX[os]) && asset.name.endsWith('.zip')
  )
}

/**
 * Official go-sintrop start command (tutorials of the go-sintrop repository) with the reward address
 * filled in. The RPC answers only to this computer: a node that mines must not be open to the internet.
 */
export function nodeCommand(os: NodeOs, address: string): string {
  const binary = os === 'windows' ? '.\\geth.exe' : './geth'
  const etherbase = address || '0x0000000000000000000000000000000000000000'
  return `${binary} --identity Sintrop --datadir ./sintrop_node --sintrop --syncmode "full" --cache=1024 --port 25225 --http --http.addr 127.0.0.1 --http.port 8545 --http.api eth,net,web3 --miner.threads=1 --miner.etherbase=${etherbase} console`
}

/** Terminal commands to unpack the release. The zip already stores geth as executable. */
export function extractCommands(os: NodeOs, assetName: string): string[] {
  if (os === 'windows') return []
  const commands = ['cd ~/Downloads', `unzip ${assetName} -d go-sintrop`, 'cd go-sintrop']
  // geth is only ad-hoc signed, so Gatekeeper blocks the browser-downloaded copy until the quarantine is lifted.
  if (os === 'macos') commands.push('xattr -d com.apple.quarantine geth')
  return commands
}

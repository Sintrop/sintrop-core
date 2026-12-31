interface UploadToIpfsProps {
  file: Blob
  ipfsApiUrl: string
}

interface ReturnUploadToIpfsProps {
  success: boolean
  hash: string
}

/** Adds a file through the main process, which can reach the IPFS API (see src/main/ipfs.ts). */
export async function uploadToIpfs(props: UploadToIpfsProps): Promise<ReturnUploadToIpfsProps> {
  const { file, ipfsApiUrl } = props

  try {
    const text = await window.api.ipfsAdd({
      apiUrl: ipfsApiUrl,
      data: new Uint8Array(await file.arrayBuffer()),
      query: 'pin=true'
    })
    const lines = text.trim().split('\n')
    return { success: true, hash: (JSON.parse(lines[lines.length - 1]) as { Hash: string }).Hash }
  } catch (e) {
    console.log(e)
    return { success: false, hash: '' }
  }
}

export function base64ToBlob(base64String: string): Blob {
  const base64WithoutPrefix = base64String.split(';base64,').pop()
  const byteCharacters = atob(base64WithoutPrefix as string)
  const byteNumbers = new Array(byteCharacters.length)
    .fill(0)
    .map((_, i) => byteCharacters.charCodeAt(i))
  const byteArray = new Uint8Array(byteNumbers)
  return new Blob([byteArray], { type: 'image/png' })
}

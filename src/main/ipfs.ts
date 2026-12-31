/**
 * Requests to the IPFS API go through the main process: a Kubo node refuses API calls carrying
 * an Origin header that it does not allow, and every request made by the window carries one.
 */

export interface IpfsAddRequest {
  apiUrl: string
  /** file content: text (source code, metadata) or bytes (images and other files) */
  data: string | Uint8Array
  /** query string of /api/v0/add, without the "?" */
  query: string
}

/** Adds a file and resolves with the response of the node (one JSON object per line). */
export async function ipfsAdd({ apiUrl, data, query }: IpfsAddRequest): Promise<string> {
  const form = new FormData()
  form.append('file', new Blob([data]))
  const response = await fetch(`${apiUrl}/api/v0/add?${query}`, { method: 'POST', body: form })
  if (!response.ok) throw new Error(`IPFS ${response.status}`)
  return response.text()
}

/** Version of the node, used by the settings to check the connection. */
export async function ipfsVersion(apiUrl: string): Promise<string> {
  const response = await fetch(`${apiUrl}/api/v0/version`, {
    method: 'POST',
    signal: AbortSignal.timeout(8_000)
  })
  if (!response.ok) throw new Error(`IPFS ${response.status}`)
  return ((await response.json()) as { Version: string }).Version
}

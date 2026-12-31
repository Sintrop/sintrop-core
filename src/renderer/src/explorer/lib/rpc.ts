import { withRpcFallback } from '@renderer/services/rpcUrl'

export class RpcError extends Error {
  code?: number
  data?: string

  constructor(message: string, code?: number, data?: string) {
    super(message)
    this.name = 'RpcError'
    this.code = code
    this.data = data
  }
}

let nextId = 1

async function postTo(url: string, body: unknown): Promise<unknown> {
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  } catch {
    throw new RpcError('network')
  }
  if (!response.ok) throw new RpcError(`http ${response.status}`, response.status)
  return response.json()
}

/** The node could not be reached or is overloaded: worth trying another official RPC. */
function isUnreachable(error: unknown): boolean {
  if (!(error instanceof RpcError)) return true
  if (error.message === 'network') return true
  return error.message.startsWith('http ') && (error.code === 429 || (error.code ?? 0) >= 500)
}

function post(body: unknown): Promise<unknown> {
  return withRpcFallback((url) => postTo(url, body), isUnreachable)
}

export async function rpc<T>(method: string, params: unknown[] = []): Promise<T> {
  const body = (await post({ jsonrpc: '2.0', id: nextId++, method, params })) as {
    result?: T
    error?: { message?: string; code?: number; data?: string }
  }
  if (body.error) throw new RpcError(body.error.message ?? 'rpc', body.error.code, body.error.data)
  return body.result as T
}

/** Sends several calls in one JSON-RPC batch. Results come back in the order of `calls`. */
export async function rpcBatch<T>(calls: { method: string; params: unknown[] }[]): Promise<T[]> {
  if (calls.length === 0) return []

  const firstId = nextId
  nextId += calls.length
  const body = (await post(
    calls.map((call, i) => ({
      jsonrpc: '2.0',
      id: firstId + i,
      method: call.method,
      params: call.params
    }))
  )) as { id: number; result?: T; error?: { message: string; code: number } }[]

  if (!Array.isArray(body)) throw new RpcError('batch not supported')

  const byId = new Map(body.map((item) => [item.id, item]))
  return calls.map((_, i) => {
    const item = byId.get(firstId + i)
    if (!item) throw new RpcError('missing batch item')
    if (item.error) throw new RpcError(item.error.message, item.error.code)
    return item.result as T
  })
}

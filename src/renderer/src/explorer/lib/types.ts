export interface Block<T = string> {
  number: string
  hash: string
  parentHash: string
  timestamp: string
  miner: string
  difficulty: string
  totalDifficulty?: string
  gasUsed: string
  gasLimit: string
  size: string
  extraData: string
  transactions: T[]
}

export interface Transaction {
  hash: string
  blockNumber: string | null
  blockHash: string | null
  from: string
  to: string | null
  value: string
  gas: string
  gasPrice: string
  input: string
  nonce: string
  transactionIndex: string | null
}

export interface Log {
  address: string
  topics: string[]
  data: string
  logIndex: string
  blockNumber: string
  transactionHash: string
}

export interface Receipt {
  status: string
  gasUsed: string
  effectiveGasPrice?: string
  contractAddress: string | null
  logs: Log[]
}

export interface CallTrace {
  type: string
  from: string
  to?: string
  value?: string
  input: string
  output?: string
  error?: string
  revertReason?: string
  calls?: CallTrace[]
}

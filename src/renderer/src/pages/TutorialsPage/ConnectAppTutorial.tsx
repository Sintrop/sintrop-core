import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { numberToHex } from 'viem'
import { sintrop } from '@renderer/chains/sintrop'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { DataItem } from '@renderer/explorer/components/ui'
import { CodeBlock, GoTo, Intro, Section, Step, Steps, Text } from './shared'

const RPC = sintrop.rpcUrls.default.http[0]
const EXPLORER = sintrop.blockExplorers.default.url
const CHAIN_HEX = numberToHex(sintrop.id)

const VIEM = `import { createPublicClient, defineChain, http } from 'viem'

export const sintrop = defineChain({
  id: ${sintrop.id},
  name: '${sintrop.name}',
  nativeCurrency: { name: 'SINTROP', symbol: 'SINTROP', decimals: 18 },
  rpcUrls: { default: { http: ['${RPC}'] } },
  blockExplorers: { default: { name: '${sintrop.blockExplorers.default.name}', url: '${EXPLORER}' } }
})

const client = createPublicClient({ chain: sintrop, transport: http() })
console.log(await client.getBlockNumber())`

const ADD_CHAIN = `await window.ethereum.request({
  method: 'wallet_addEthereumChain',
  params: [
    {
      chainId: '${CHAIN_HEX}',
      chainName: '${sintrop.name}',
      nativeCurrency: { name: 'SINTROP', symbol: 'SINTROP', decimals: 18 },
      rpcUrls: ['${RPC}'],
      blockExplorerUrls: ['${EXPLORER}']
    }
  ]
})`

const LEGACY = `await walletClient.writeContract({
  address,
  abi,
  functionName,
  args,
  type: 'legacy'
})`

const HARDHAT = `module.exports = {
  solidity: {
    version: '0.8.27',
    settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: 'paris' }
  },
  networks: {
    sintrop: { url: '${RPC}', chainId: ${sintrop.id} }
  }
}`

export function ConnectAppTutorial(): JSX.Element {
  const { t } = useTranslation()

  return (
    <ScreenPage pageTitle={t('tutorials.list.connectApp.title')} showBack>
      <div className="max-w-[820px] flex flex-col gap-4">
        <Intro title={t('tutorials.connectApp.introTitle')}>
          <Text>{t('tutorials.connectApp.introText')}</Text>
        </Intro>
        <Section title={t('tutorials.connectApp.dataTitle')}>
          <div>
            <DataItem label={t('tutorials.connectApp.name')}>{sintrop.name}</DataItem>
            <DataItem label="Chain ID">
              {sintrop.id} ({CHAIN_HEX})
            </DataItem>
            <DataItem label="RPC">{RPC}</DataItem>
            <DataItem label={t('tutorials.connectApp.currency')}>SINTROP (18)</DataItem>
            <DataItem label="Explorer">{EXPLORER}</DataItem>
          </div>
        </Section>
        <Steps>
          <Step index={1} title={t('tutorials.connectApp.readTitle')}>
            <Text>{t('tutorials.connectApp.readText')}</Text>
            <CodeBlock code={VIEM} />
          </Step>
          <Step index={2} title={t('tutorials.connectApp.walletTitle')}>
            <Text>{t('tutorials.connectApp.walletText')}</Text>
            <CodeBlock code={ADD_CHAIN} />
          </Step>
          <Step index={3} title={t('tutorials.connectApp.txTitle')}>
            <Text>{t('tutorials.connectApp.txText')}</Text>
            <CodeBlock code={LEGACY} />
          </Step>
          <Step index={4} title={t('tutorials.connectApp.contractsTitle')}>
            <Text>{t('tutorials.connectApp.contractsText')}</Text>
            <CodeBlock code={HARDHAT} />
            <GoTo
              path="/tutorials/publish-contract"
              label={t('tutorials.list.publishContract.title')}
            />
          </Step>
          <Step index={5} title={t('tutorials.connectApp.rpcTitle')}>
            <Text>{t('tutorials.connectApp.rpcText')}</Text>
            <GoTo path="/tutorials/rpc" label={t('tutorials.list.rpc.title')} />
          </Step>
        </Steps>
      </div>
    </ScreenPage>
  )
}

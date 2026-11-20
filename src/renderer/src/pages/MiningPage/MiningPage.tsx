import { JSX, ReactNode, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { getAddress, isAddress } from 'viem'
import { useAccount } from 'wagmi'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { useLatestBlock } from '@renderer/explorer/hooks'
import { CopyRow } from '@renderer/explorer/components/ui'
import {
  extractCommands,
  GO_SINTROP_RELEASES_URL,
  NodeOs,
  nodeCommand,
  pickReleaseAsset,
  ReleaseAsset,
  SINTROP_TUTORIALS_URL
} from '@renderer/utils/goSintrop'

const OS_LIST: NodeOs[] = ['windows', 'ubuntu', 'macos']

/** Latest go-sintrop release, so the download link follows new versions without an app update. */
function useLatestRelease(): { tag: string; assets: ReleaseAsset[] } | undefined {
  const { data } = useQuery({
    queryKey: ['goSintropLatestRelease'],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const response = await fetch(
        'https://api.github.com/repos/Sintrop/go-sintrop/releases/latest'
      )
      if (!response.ok) throw new Error(`GitHub ${response.status}`)
      const json = await response.json()
      return { tag: String(json.tag_name), assets: (json.assets ?? []) as ReleaseAsset[] }
    }
  })
  return data
}

function Step({
  index,
  title,
  children
}: {
  index: number
  title: string
  children: ReactNode
}): JSX.Element {
  return (
    <div className="flex gap-4">
      <span className="w-7 h-7 shrink-0 rounded-full bg-green-primary text-white text-sm font-bold flex items-center justify-center">
        {index}
      </span>
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <p className="text-white font-semibold">{title}</p>
        {children}
      </div>
    </div>
  )
}

const Text = ({ children }: { children: ReactNode }): JSX.Element => (
  <p className="text-gray-300 text-sm">{children}</p>
)

export function MiningPage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { address, isConnected } = useAccount()
  const latest = useLatestBlock()
  const release = useLatestRelease()
  const [os, setOs] = useState<NodeOs>('windows')
  const [typed, setTyped] = useState('')
  const reward = (isConnected ? address : typed.trim()) ?? ''
  const validAddress = isAddress(reward) ? getAddress(reward) : ''
  const asset = release ? pickReleaseAsset(release.assets, os) : undefined
  const assetName =
    asset?.name ??
    `go-sintrop-${os === 'windows' ? 'win64' : os === 'macos' ? 'osx' : 'linux'}-${release?.tag ?? 'vX.Y.Z'}.zip`
  const button = 'h-10 px-4 rounded-xl text-sm font-semibold hover:cursor-pointer flex items-center'

  return (
    <ScreenPage pageTitle={t('mining.title')}>
      <div className="max-w-[820px] flex flex-col gap-4">
        <section className="p-5 rounded-2xl bg-accent/10 border border-accent/30 flex flex-col gap-2">
          <p className="text-white font-bold text-lg">{t('mining.introTitle')}</p>
          <Text>{t('mining.introText')}</Text>
          <Text>{t('mining.introSmallNetwork')}</Text>
        </section>

        <section className="p-5 rounded-2xl bg-card-1 border border-border flex flex-col gap-3">
          <p className="text-white font-bold text-lg">{t('mining.addressTitle')}</p>
          {isConnected ? (
            <>
              <Text>{t('mining.addressConnected')}</Text>
              <p className="text-white text-sm font-mono">{address}</p>
            </>
          ) : (
            <>
              <Text>{t('mining.addressPaste')}</Text>
              <input
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder="0x..."
                spellCheck={false}
                className="h-11 px-3 rounded-xl bg-card-2 border border-border text-white outline-none focus:border-accent/50"
              />
              {typed && !validAddress && (
                <p className="text-red-300 text-xs">{t('overview.invalidAddress')}</p>
              )}
            </>
          )}
        </section>

        <div className="flex p-1 rounded-xl bg-card-1 border border-border">
          {OS_LIST.map((item) => (
            <button
              key={item}
              onClick={() => setOs(item)}
              className={`flex-1 h-10 rounded-lg font-semibold hover:cursor-pointer ${os === item ? 'bg-green-primary text-white' : 'text-gray-300'}`}
            >
              {t(`mining.os.${item}`)}
            </button>
          ))}
        </div>

        <section className="p-5 rounded-2xl bg-card-1 border border-border flex flex-col gap-6">
          <Step index={1} title={t('mining.downloadTitle')}>
            <Text>{t(`mining.download.${os}`, { file: assetName })}</Text>
            {os === 'macos' && <Text>{t('mining.macAppleSilicon')}</Text>}
            <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 flex flex-col gap-1">
              <p className="text-amber-300 text-sm font-semibold">
                {t('mining.unknownSourceTitle')}
              </p>
              <p className="text-gray-200 text-sm">{t('mining.unknownSourceText')}</p>
              <p className="text-gray-200 text-sm">{t(`mining.unknownSource.${os}`)}</p>
            </div>
            <a
              href={asset?.browser_download_url ?? GO_SINTROP_RELEASES_URL}
              target="_blank"
              rel="noreferrer"
              className={`self-start bg-green-primary hover:bg-green-hover text-white ${button}`}
            >
              {release
                ? t('mining.downloadButton', { version: release.tag })
                : t('mining.openReleases')}
            </a>
          </Step>
          <Step index={2} title={t('mining.extractTitle')}>
            <Text>{t(`mining.extract.${os}`)}</Text>
            {extractCommands(os, assetName).map((command) => (
              <CopyRow key={command} value={command} mono />
            ))}
          </Step>
          <Step index={3} title={t('mining.runTitle')}>
            <Text>{t(`mining.run.${os}`)}</Text>
            <CopyRow value={nodeCommand(os, validAddress)} mono />
            <Text>
              {validAddress ? t('mining.runAddressFilled') : t('mining.runAddressMissing')}
            </Text>
          </Step>
          <Step index={4} title={t('mining.syncTitle')}>
            <Text>{t('mining.syncText')}</Text>
            {latest !== undefined && (
              <p className="text-white text-sm">
                {t('mining.currentBlock', {
                  block: Intl.NumberFormat(i18n.language).format(latest)
                })}
              </p>
            )}
          </Step>
          <Step index={5} title={t('mining.mineTitle')}>
            <Text>{t('mining.mineText')}</Text>
            <CopyRow value="miner.start()" mono />
            <Text>{t('mining.stopText')}</Text>
            <CopyRow value="miner.stop()" mono />
            <Text>{t('mining.exitText')}</Text>
          </Step>
          <Step index={6} title={t('mining.rewardTitle')}>
            <Text>{t('mining.rewardText')}</Text>
            {isConnected && (
              <button
                className={`self-start border border-accent/50 text-accent hover:bg-accent/10 ${button}`}
                onClick={() => navigate('/my-tokens')}
              >
                {t('mining.openMyTokens')}
              </button>
            )}
          </Step>
        </section>

        <section className="p-5 rounded-2xl bg-card-1 border border-border flex flex-col gap-2">
          <p className="text-white font-bold">{t('mining.tipsTitle')}</p>
          <Text>{t('mining.tipComputerOn')}</Text>
          <Text>{t('mining.tipRenewable')}</Text>
        </section>

        <section className="p-5 rounded-2xl bg-card-1 border border-accent/30 flex flex-col gap-3">
          <p className="text-white font-bold text-lg">{t('mining.guideTitle')}</p>
          <Text>{t('mining.guideText')}</Text>
          <a
            href={SINTROP_TUTORIALS_URL}
            target="_blank"
            rel="noreferrer"
            className={`self-start bg-green-primary hover:bg-green-hover text-white ${button}`}
          >
            {t('mining.openTutorials')}
          </a>
        </section>
      </div>
    </ScreenPage>
  )
}

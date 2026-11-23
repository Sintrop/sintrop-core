import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { OFFICIAL_URLS, UrlType } from '@renderer/contexts/SettingsContext'
import { useSettingsContext } from '@renderer/hooks/useSettingsContext'
import { useActiveRpc } from '@renderer/services/rpcUrl'
import { checkIpfsApi, checkIpfsGateway, checkRpc } from './checks'
import { ServerList } from './components/ServerList'

export function SettingsPage(): JSX.Element {
  const { t } = useTranslation()
  const settings = useSettingsContext()
  const activeRpc = useActiveRpc()

  const handlers = (
    type: UrlType
  ): Pick<Parameters<typeof ServerList>[0], 'onSelect' | 'onAdd' | 'onRemove' | 'official'> => ({
    official: OFFICIAL_URLS[type],
    onSelect: (url) => settings.changeBaseUrl({ type, url }),
    onAdd: (url) => settings.addUrlToList({ type, url }),
    onRemove: (url) => settings.removeUrl({ type, url })
  })

  return (
    <ScreenPage pageTitle={t('settings')} subtitle={t('settingsPage.subtitle')}>
      <div className="flex flex-col max-w-[760px] gap-5">
        <ServerList
          title="RPC"
          description={t('settingsPage.rpcDescription')}
          urls={settings.rpcList}
          selected={settings.rpcUrl}
          active={activeRpc}
          check={checkRpc}
          {...handlers('rpc')}
        />
        <ServerList
          title={t('settingsPage.ipfsApiTitle')}
          description={t('settingsPage.ipfsApiDescription')}
          urls={settings.ipfsApiList}
          selected={settings.ipfsApiUrl}
          check={checkIpfsApi}
          {...handlers('ipfsApi')}
        />
        <ServerList
          title={t('settingsPage.ipfsGatewayTitle')}
          description={t('settingsPage.ipfsGatewayDescription')}
          urls={settings.ipfsGatewayList}
          selected={settings.ipfsGatewayURL}
          check={checkIpfsGateway}
          {...handlers('ipfsGateway')}
        />
      </div>
    </ScreenPage>
  )
}

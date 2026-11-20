import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { NetworkData } from './components/NetworkData'

export function NetworkPage(): JSX.Element {
  const { t } = useTranslation()

  return (
    <ScreenPage pageTitle={t('menu.network')}>
      <NetworkData />
    </ScreenPage>
  )
}

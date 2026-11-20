import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { AppCard } from '@renderer/components/AppCard/AppCard'
import { apps } from '@renderer/data/apps'

export function AppsPage(): JSX.Element {
  const { t } = useTranslation()

  return (
    <ScreenPage pageTitle={t('apps.title')} subtitle={t('apps.subtitle')}>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {apps.map((app) => (
          <AppCard key={app.slug} app={app} />
        ))}
      </div>

      <div className="p-5 rounded-2xl border border-dashed border-border text-sm text-muted">
        {t('apps.howToVerify')}
      </div>
    </ScreenPage>
  )
}

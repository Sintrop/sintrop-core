import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { IconType } from 'react-icons'
import {
  MdAccountBalanceWallet,
  MdDescription,
  MdIntegrationInstructions,
  MdMemory,
  MdStorage
} from 'react-icons/md'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'

const TUTORIALS: { slug: string; key: string; icon: IconType }[] = [
  { slug: 'first-steps', key: 'firstSteps', icon: MdAccountBalanceWallet },
  { slug: 'mining', key: 'mining', icon: MdMemory },
  { slug: 'rpc', key: 'rpc', icon: MdStorage },
  { slug: 'connect-app', key: 'connectApp', icon: MdIntegrationInstructions },
  { slug: 'publish-contract', key: 'publishContract', icon: MdDescription }
]

export function TutorialsPage(): JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <ScreenPage pageTitle={t('tutorials.title')} subtitle={t('tutorials.subtitle')}>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {TUTORIALS.map(({ slug, key, icon: Icon }) => (
          <button
            key={slug}
            onClick={() => navigate(`/tutorials/${slug}`)}
            className="flex gap-4 p-5 rounded-2xl bg-card-1 border border-border text-left hover:border-accent/40 hover:cursor-pointer duration-150"
          >
            <span className="w-11 h-11 shrink-0 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
              <Icon size={24} />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-white font-bold">{t(`tutorials.list.${key}.title`)}</span>
              <span className="text-muted text-sm">{t(`tutorials.list.${key}.text`)}</span>
            </span>
          </button>
        ))}
      </div>
    </ScreenPage>
  )
}

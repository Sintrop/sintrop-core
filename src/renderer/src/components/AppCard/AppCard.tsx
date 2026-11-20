import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { MdVerified } from 'react-icons/md'
import { ImpactApp } from '@renderer/data/apps'

interface Props {
  app: ImpactApp
}

export function AppCard({ app }: Props): JSX.Element {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const description = i18n.language === 'pt' ? app.description.pt : app.description.en

  return (
    <button
      onClick={() => navigate(`/apps/${app.slug}`)}
      className="flex flex-col gap-4 p-5 rounded-2xl bg-card-1 border border-border text-left hover:border-accent/40 hover:cursor-pointer duration-150"
    >
      <div className="flex items-center gap-3">
        <img
          src={app.icon}
          alt=""
          className="w-12 h-12 rounded-xl object-cover bg-card-2 shrink-0"
        />
        <p className="text-white font-bold leading-tight">{app.name}</p>
      </div>

      <p className="text-muted text-sm line-clamp-3 flex-1">{description}</p>

      <div className="flex items-center gap-2 text-accent text-xs font-semibold">
        <MdVerified size={16} />
        {t('apps.verifiedContracts', { count: app.contracts.length })}
      </div>
    </button>
  )
}

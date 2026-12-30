import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router-dom'
import { MdCode, MdOpenInNew, MdSearch } from 'react-icons/md'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { getApp } from '@renderer/data/apps'
import { gasDistributor } from '@renderer/services/gasDistributor'
import { GasDistributorPanel } from './components/GasDistributorPanel'
import { ContractItem } from './components/Contracts/ContractItem'

export function AppDetailsPage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const { slug } = useParams()
  const navigate = useNavigate()
  const app = getApp(slug)
  const [search, setSearch] = useState('')

  if (!app) {
    return (
      <ScreenPage pageTitle={t('appDetails.notFound')} showBack>
        <p className="text-muted">{t('appDetails.notFoundDescription')}</p>
      </ScreenPage>
    )
  }

  const query = search.trim().toLowerCase()
  const contracts = query
    ? app.contracts.filter(
        (contract) =>
          contract.name.toLowerCase().includes(query) ||
          contract.address.toLowerCase().includes(query)
      )
    : app.contracts

  return (
    <ScreenPage pageTitle={app.name} showBack>
      <section className="flex gap-6 p-6 rounded-2xl bg-card-1 border border-border">
        <img
          src={app.icon}
          alt=""
          className="w-24 h-24 rounded-2xl object-cover bg-card-2 shrink-0"
        />

        <div className="flex flex-col gap-4">
          <p className="text-gray-200">
            {i18n.language === 'pt' ? app.description.pt : app.description.en}
          </p>

          <div className="flex flex-wrap gap-3">
            {app.screen && (
              <button
                onClick={() => navigate(app.screen!)}
                className="h-9 px-4 rounded-xl bg-green-primary hover:bg-green-hover text-sm text-white font-semibold hover:cursor-pointer"
              >
                {t('appDetails.open')}
              </button>
            )}
            {app.website && <LinkButton href={app.website} label={t('appDetails.website')} />}
            <LinkButton href={app.repository} label={t('appDetails.repository')} code />
          </div>
        </div>
      </section>

      {gasDistributor && app.contracts.some((c) => c.address === gasDistributor?.address) && (
        <GasDistributorPanel />
      )}

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-white font-bold text-xl">
            {t('appDetails.contracts')}{' '}
            <span className="text-muted font-normal">({app.contracts.length})</span>
          </h2>

          {app.contracts.length > 5 && (
            <div className="flex items-center gap-2 h-10 w-[320px] px-3 rounded-xl bg-card-1 border border-border">
              <MdSearch className="text-muted" size={18} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('appDetails.searchContract')}
                className="flex-1 bg-transparent text-white text-sm outline-none placeholder:text-muted"
              />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          {contracts.map((contract) => (
            <ContractItem key={contract.address} contract={contract} />
          ))}
        </div>
      </section>
    </ScreenPage>
  )
}

function LinkButton({
  href,
  label,
  code
}: {
  href: string
  label: string
  code?: boolean
}): JSX.Element {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex items-center gap-2 h-9 px-4 rounded-xl bg-card-2 border border-border text-sm text-white font-semibold hover:border-accent/40"
    >
      {code ? <MdCode size={18} /> : <MdOpenInNew size={16} />}
      {label}
    </a>
  )
}

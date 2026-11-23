import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import { IconType } from 'react-icons'
import {
  MdAccountBalanceWallet,
  MdApps,
  MdCloudUpload,
  MdDashboard,
  MdHub,
  MdMemory,
  MdDescription,
  MdSearch,
  MdSettings,
  MdSwapHoriz
} from 'react-icons/md'
import LogoSintrop from '../../assets/images/white-logo.png'

export function SideMenu(): JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <aside className="w-[248px] h-screen fixed left-0 top-0 bg-sidebar border-r border-border flex flex-col">
      <button
        className="flex items-center h-16 px-6 hover:cursor-pointer shrink-0"
        onClick={() => navigate('/', { replace: true })}
      >
        <img src={LogoSintrop} alt="Sintrop" className="w-28 object-contain" />
      </button>

      <nav className="flex-1 flex flex-col gap-1 px-3 py-4">
        <NavItem icon={MdDashboard} label={t('menu.overview')} path="/" />
        <NavItem icon={MdSearch} label={t('menu.explorer')} path="/explorer" />
        <NavItem icon={MdAccountBalanceWallet} label={t('menu.myTokens')} path="/my-tokens" />
        <NavItem icon={MdSwapHoriz} label="Sinswap" path="/sinswap" />
        <NavItem icon={MdApps} label={t('menu.apps')} path="/apps" />
        <NavItem
          icon={MdDescription}
          label={t('menu.contracts')}
          path="/contracts"
          also={['/contract/', '/deploy']}
        />
        <NavItem icon={MdHub} label={t('menu.network')} path="/network" />
        <NavItem icon={MdMemory} label={t('menu.mining')} path="/mining" />
        <NavItem icon={MdCloudUpload} label={t('menu.ipfs')} path="/ipfs" />
      </nav>

      <div className="px-3 py-3 border-t border-border shrink-0">
        <NavItem icon={MdSettings} label={t('menu.settings')} path="/settings" />
      </div>
    </aside>
  )
}

interface NavItemProps {
  icon: IconType
  label: string
  path: string
  /** other routes that belong to this item */
  also?: string[]
}

function NavItem({ icon: Icon, label, path, also = [] }: NavItemProps): JSX.Element {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const active =
    path === '/' ? pathname === '/' : [path, ...also].some((prefix) => pathname.startsWith(prefix))

  return (
    <button
      onClick={() => navigate(path)}
      className={`w-full flex items-center gap-3 h-10 px-3 rounded-xl text-sm font-semibold hover:cursor-pointer duration-150 ${
        active ? 'bg-accent/10 text-accent' : 'text-gray-300 hover:bg-card-1 hover:text-white'
      }`}
    >
      <Icon size={20} />
      {label}
    </button>
  )
}

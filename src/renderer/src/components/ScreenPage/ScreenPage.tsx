import { JSX, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { MdArrowBack } from 'react-icons/md'
import { SideMenu } from '../SideMenu/SideMenu'
import { NetworkStatus } from './components/NetworkStatus'
import { LanguageSwitch } from './components/LanguageSwitch'
import { ConnectButton } from './components/ConnectButton'
import { Search } from '@renderer/explorer/components/Search'

interface Props {
  pageTitle: string
  subtitle?: string
  showBack?: boolean
  children: ReactNode
}

export function ScreenPage({ children, pageTitle, subtitle, showBack }: Props): JSX.Element {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-bg">
      <SideMenu />

      <div className="ml-[248px] flex flex-col min-h-screen">
        <header className="h-16 sticky top-0 z-10 bg-bg/90 backdrop-blur border-b border-border flex items-center justify-between px-8 shrink-0">
          <div className="flex items-center gap-6 min-w-0 flex-1">
            <NetworkStatus />
            <div className="w-full max-w-[420px] min-w-[220px]">
              <Search />
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 ml-4">
            <LanguageSwitch />
            <ConnectButton />
          </div>
        </header>

        <main className="flex-1 px-8 py-8">
          <div className="max-w-[1100px] mx-auto flex flex-col gap-8">
            <div className="flex items-start gap-4">
              {showBack && (
                <button
                  onClick={() => navigate(-1)}
                  className="mt-1 w-9 h-9 rounded-xl bg-card-1 border border-border flex items-center justify-center text-gray-300 hover:text-white hover:cursor-pointer shrink-0"
                >
                  <MdArrowBack size={20} />
                </button>
              )}

              <div className="flex flex-col gap-1">
                <h1 className="font-bold text-white text-3xl">{pageTitle}</h1>
                {subtitle && <p className="text-muted">{subtitle}</p>}
              </div>
            </div>

            {children}
          </div>
        </main>
      </div>
    </div>
  )
}

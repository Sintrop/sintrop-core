import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { Card } from '@renderer/explorer/components/ui'
import { RC, SIN, sinswap, Token } from '@renderer/sinswap/sinswap'
import { SwapCard } from './SwapCard'
import { LiquidityCard } from './LiquidityCard'
import { PoolsCard } from './PoolsCard'

type Tab = 'swap' | 'liquidity' | 'pools'
const STORAGE_KEY = 'sinswapTokens'

function savedTokens(): Token[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as Token[]
  } catch {
    return []
  }
}

export function SinswapPage(): JSX.Element {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('swap')
  const [extra, setExtra] = useState<Token[]>(savedTokens)
  const tokens = [SIN, ...(RC ? [RC] : []), ...extra]

  function addToken(token: Token): void {
    if (tokens.some((item) => item.address.toLowerCase() === token.address.toLowerCase())) return
    const next = [...extra, token]
    setExtra(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // kept only for this session
    }
  }

  return (
    <ScreenPage pageTitle="Sinswap" subtitle={t('sinswap.subtitle')} showBack>
      {!sinswap ? (
        <Card>
          <p className="py-6 text-center text-sm text-gray-300">{t('sinswap.notDeployed')}</p>
        </Card>
      ) : (
        <>
          <div className="flex p-1 rounded-xl bg-card-1 border border-border w-fit">
            {(['swap', 'liquidity', 'pools'] as Tab[]).map((item) => (
              <button
                key={item}
                onClick={() => setTab(item)}
                className={`h-9 px-4 rounded-lg text-sm font-semibold hover:cursor-pointer ${tab === item ? 'bg-card-3 text-white' : 'text-gray-300'}`}
              >
                {t(`sinswap.tab.${item}`)}
              </button>
            ))}
          </div>
          {tab === 'swap' && <SwapCard tokens={tokens} onAddToken={addToken} />}
          {tab === 'liquidity' && <LiquidityCard tokens={tokens} onAddToken={addToken} />}
          {tab === 'pools' && <PoolsCard />}
          <p className="text-xs text-muted max-w-[720px]">{t('sinswap.disclaimer')}</p>
        </>
      )}
    </ScreenPage>
  )
}

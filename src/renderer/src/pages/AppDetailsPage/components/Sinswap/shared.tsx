import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isAddress } from 'viem'
import { tokenFor, Token } from '@renderer/sinswap/sinswap'

export const input =
  'w-full h-10 px-3 rounded-xl bg-card-2 border border-border text-white outline-none placeholder:text-muted focus:border-accent/50'
export const primary =
  'w-full h-11 px-4 rounded-xl bg-green-primary hover:bg-green-hover text-white text-sm font-semibold hover:cursor-pointer disabled:opacity-40 disabled:cursor-default'

export function TokenSelect({
  tokens,
  value,
  onChange,
  onAdd
}: {
  tokens: Token[]
  value: Token
  onChange: (token: Token) => void
  onAdd: (token: Token) => void
}): JSX.Element {
  const { t } = useTranslation()
  const [adding, setAdding] = useState(false)
  const [address, setAddress] = useState('')
  const [error, setError] = useState(false)

  async function add(): Promise<void> {
    setError(false)
    try {
      const token = await tokenFor(address.trim())
      onAdd(token)
      onChange(token)
      setAdding(false)
      setAddress('')
    } catch {
      setError(true)
    }
  }

  if (adding) {
    return (
      <div className="flex flex-col gap-1 w-56">
        <div className="flex gap-1">
          <input
            className={input}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="0x..."
            spellCheck={false}
          />
          <button
            className="h-10 px-3 rounded-xl bg-card-3 text-white text-sm font-semibold hover:cursor-pointer disabled:opacity-40"
            disabled={!isAddress(address.trim())}
            onClick={add}
          >
            OK
          </button>
        </div>
        {error && <span className="text-xs text-red-300">{t('sinswap.tokenNotFound')}</span>}
      </div>
    )
  }

  return (
    <select
      className="h-10 px-3 rounded-xl bg-card-3 border border-border text-white text-sm font-bold w-40"
      value={value.address}
      onChange={(e) => {
        if (e.target.value === 'add') return setAdding(true)
        const token = tokens.find((item) => item.address === e.target.value)
        if (token) onChange(token)
      }}
    >
      {tokens.map((token) => (
        <option key={token.address} value={token.address}>
          {token.symbol}
        </option>
      ))}
      <option value="add">{t('sinswap.addToken')}</option>
    </select>
  )
}

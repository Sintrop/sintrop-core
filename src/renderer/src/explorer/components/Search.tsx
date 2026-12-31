import { FormEvent, JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { MdSearch } from 'react-icons/md'
import { detectInputType } from '../lib/format'
import { getBlock, getTransaction } from '../lib/chain'

/** Search by address, transaction hash, block number or block hash. */
export function Search({ large }: { large?: boolean }): JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)

  async function handleSearch(e: FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    setError(null)
    const value = input.trim()
    const type = detectInputType(value)

    if (type === 'unknown') return setError(t('explorer.searchInvalid'))
    if (type === 'address') return navigate(`/explorer/address/${value}`)
    if (type === 'blockNumber') return navigate(`/explorer/block/${value}`)

    setSearching(true)
    try {
      if (await getTransaction(value)) return navigate(`/explorer/tx/${value}`)
      if (await getBlock(value)) return navigate(`/explorer/block/${value}`)
      setError(t('explorer.searchNotFound'))
    } catch {
      navigate(`/explorer/tx/${value}`)
    } finally {
      setSearching(false)
    }
  }

  return (
    <form onSubmit={handleSearch} className="flex flex-col gap-1 w-full">
      <div
        className={`flex items-center gap-2 rounded-xl bg-card-1 border border-border px-3 ${large ? 'h-12' : 'h-10'}`}
      >
        <MdSearch className="text-muted shrink-0" size={18} />
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value)
            setError(null)
          }}
          placeholder={t('explorer.searchPlaceholder')}
          spellCheck={false}
          className="flex-1 min-w-0 bg-transparent text-white text-sm outline-none placeholder:text-muted"
        />
        {large && (
          <button
            type="submit"
            disabled={searching}
            className="h-8 px-4 rounded-lg bg-green-primary hover:bg-green-hover text-white text-sm font-semibold hover:cursor-pointer disabled:opacity-60"
          >
            {searching ? t('explorer.searching') : t('explorer.search')}
          </button>
        )}
      </div>
      {error && <p className="text-red-300 text-xs px-1">{error}</p>}
    </form>
  )
}

import { JSX, ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MdCheck, MdContentCopy } from 'react-icons/md'

export function Card({
  title,
  action,
  children
}: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
}): JSX.Element {
  return (
    <section className="flex flex-col rounded-2xl bg-card-1 border border-border min-w-0">
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
          <h2 className="text-white font-bold">{title}</h2>
          {action && <div className="text-sm text-muted">{action}</div>}
        </div>
      )}
      <div className="px-5 py-2">{children}</div>
    </section>
  )
}

export function DataItem({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="grid grid-cols-[200px_minmax(0,1fr)] gap-4 py-3 border-b border-border last:border-0 text-sm">
      <p className="text-muted">{label}</p>
      <div className="text-white min-w-0 break-words">{children}</div>
    </div>
  )
}

export function Stat({
  label,
  value,
  hint
}: {
  label: string
  value?: ReactNode
  hint?: ReactNode
}): JSX.Element {
  return (
    <div className="flex flex-col gap-1 p-4 rounded-2xl bg-card-1 border border-border min-w-0">
      <p className="text-muted text-xs truncate">{label}</p>
      <div className="text-white font-bold text-lg truncate">
        {value ?? <span className="block h-6 w-20 rounded bg-card-3 animate-pulse" />}
      </div>
      {hint && <p className="text-muted text-xs truncate">{hint}</p>}
    </div>
  )
}

export function Loading({ rows = 5 }: { rows?: number }): JSX.Element {
  return (
    <div className="flex flex-col gap-3 py-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-5 rounded bg-card-3 animate-pulse" />
      ))}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }): JSX.Element {
  return <p className="py-6 text-center text-sm text-muted">{children}</p>
}

export function RpcErrorMessage({ onRetry }: { onRetry?: () => void }): JSX.Element {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-sm">
      <p className="text-red-300">{t('explorer.rpcError')}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 h-8 rounded-lg bg-card-2 border border-border text-white hover:cursor-pointer"
        >
          {t('explorer.retry')}
        </button>
      )}
    </div>
  )
}

export function CopyButton({ value }: { value: string }): JSX.Element {
  const [copied, setCopied] = useState(false)
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(value)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
      className="text-muted hover:text-white hover:cursor-pointer shrink-0"
    >
      {copied ? <MdCheck size={15} className="text-accent" /> : <MdContentCopy size={14} />}
    </button>
  )
}

/** A value that copies itself on click (commands, addresses). */
export function CopyRow({ value, mono }: { value: string; mono?: boolean }): JSX.Element {
  const [copied, setCopied] = useState(false)
  return (
    <button
      className="w-full flex items-center gap-3 p-3 rounded-xl bg-bg border border-border text-left hover:border-accent/40 hover:cursor-pointer"
      onClick={() => {
        navigator.clipboard.writeText(value)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
    >
      <span
        className={`flex-1 min-w-0 text-sm break-all ${mono ? 'font-mono text-accent' : 'text-white'}`}
      >
        {value}
      </span>
      {copied ? (
        <MdCheck size={16} className="text-accent shrink-0" />
      ) : (
        <MdContentCopy size={14} className="text-muted shrink-0" />
      )}
    </button>
  )
}

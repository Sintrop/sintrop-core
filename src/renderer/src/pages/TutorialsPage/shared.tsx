import { JSX, ReactNode, useState } from 'react'
import { MdCheck, MdContentCopy } from 'react-icons/md'
import { useNavigate } from 'react-router-dom'

export function Step({
  index,
  title,
  children
}: {
  index: number
  title: string
  children: ReactNode
}): JSX.Element {
  return (
    <div className="flex gap-4">
      <span className="w-7 h-7 shrink-0 rounded-full bg-green-primary text-white text-sm font-bold flex items-center justify-center">
        {index}
      </span>
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <p className="text-white font-semibold">{title}</p>
        {children}
      </div>
    </div>
  )
}

export const Text = ({ children }: { children: ReactNode }): JSX.Element => (
  <p className="text-gray-300 text-sm">{children}</p>
)

export function Intro({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <section className="p-5 rounded-2xl bg-accent/10 border border-accent/30 flex flex-col gap-2">
      <p className="text-white font-bold text-lg">{title}</p>
      {children}
    </section>
  )
}

export function Section({ title, children }: { title?: string; children: ReactNode }): JSX.Element {
  return (
    <section className="p-5 rounded-2xl bg-card-1 border border-border flex flex-col gap-3">
      {title && <p className="text-white font-bold text-lg">{title}</p>}
      {children}
    </section>
  )
}

export const Steps = ({ children }: { children: ReactNode }): JSX.Element => (
  <section className="p-5 rounded-2xl bg-card-1 border border-border flex flex-col gap-6">
    {children}
  </section>
)

/** Commands or code kept with their line breaks; the whole block is copied on click. */
export function CodeBlock({ code }: { code: string }): JSX.Element {
  const [copied, setCopied] = useState(false)
  return (
    <button
      className="w-full flex items-start gap-3 p-3 rounded-xl bg-bg border border-border text-left hover:border-accent/40 hover:cursor-pointer"
      onClick={() => {
        navigator.clipboard.writeText(code)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
    >
      <pre className="flex-1 min-w-0 text-sm font-mono text-accent whitespace-pre-wrap break-words">
        {code}
      </pre>
      {copied ? (
        <MdCheck size={16} className="text-accent shrink-0" />
      ) : (
        <MdContentCopy size={14} className="text-muted shrink-0" />
      )}
    </button>
  )
}

/** Opens another screen of the app. */
export function GoTo({ path, label }: { path: string; label: string }): JSX.Element {
  const navigate = useNavigate()
  return (
    <button
      onClick={() => navigate(path)}
      className="self-start h-10 px-4 rounded-xl border border-accent/50 text-accent hover:bg-accent/10 text-sm font-semibold hover:cursor-pointer"
    >
      {label}
    </button>
  )
}

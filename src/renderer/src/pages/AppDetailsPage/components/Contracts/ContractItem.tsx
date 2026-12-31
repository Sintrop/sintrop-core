import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  MdCheck,
  MdCode,
  MdContentCopy,
  MdExpandLess,
  MdExpandMore,
  MdOpenInNew,
  MdVerified
} from 'react-icons/md'
import { useQuery } from '@tanstack/react-query'
import { AppContract, hasLocalSources, loadSources } from '@renderer/data/apps'
import { SourceFiles } from '@renderer/components/SourceFiles/SourceFiles'
import { MethodAbiProps } from '@renderer/types/contract'
import { Link } from 'react-router-dom'
import { MethodItem } from './MethodItem/MethodItem'

interface Props {
  contract: AppContract
}

export function ContractItem({ contract }: Props): JSX.Element {
  const { t } = useTranslation()
  const [panel, setPanel] = useState<'methods' | 'code'>()
  const [copied, setCopied] = useState(false)
  const localSources = hasLocalSources(contract)
  const sources = useQuery({
    queryKey: ['appSources', contract.deployment, contract.sourceFile],
    queryFn: () => loadSources(contract),
    enabled: panel === 'code',
    staleTime: Infinity
  })
  const toggle = (value: 'methods' | 'code'): void =>
    setPanel((current) => (current === value ? undefined : value))

  const methods = (contract.abi as MethodAbiProps[]).filter(
    (item) => item.type === 'function' && item.name
  )
  const readMethods = methods.filter((item) => ['view', 'pure'].includes(item.stateMutability))
  const writeMethods = methods.filter((item) => !['view', 'pure'].includes(item.stateMutability))

  function copyAddress(): void {
    navigator.clipboard.writeText(contract.address)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="flex flex-col rounded-2xl bg-card-1 border border-border">
      <div className="flex items-center justify-between gap-4 p-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-3">
            <p className="text-white font-bold">{contract.name}</p>
            <span className="px-2 py-0.5 rounded-md bg-card-3 text-xs text-gray-200 font-semibold">
              {contract.version}
              {contract.deployedAt && ` · ${contract.deployedAt.split('-').reverse().join('/')}`}
            </span>
            <span className="flex items-center gap-1 text-accent text-xs font-semibold">
              <MdVerified size={14} />
              {t('appDetails.sourceCodeVerified')}
            </span>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted">
            <span className="font-mono">{contract.address}</span>
            <button
              onClick={copyAddress}
              title={t('appDetails.copyAddress')}
              className="hover:text-white hover:cursor-pointer"
            >
              {copied ? <MdCheck size={16} className="text-accent" /> : <MdContentCopy size={14} />}
            </button>
            <Link
              to={`/explorer/address/${contract.address}`}
              title={t('appDetails.openInExplorer')}
              className="hover:text-white"
            >
              <MdOpenInNew size={15} />
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {contract.sourceUrl && (
            <a
              href={contract.sourceUrl}
              target="_blank"
              rel="noreferrer"
              title={t('appDetails.sourceOnGithub')}
              className="flex items-center gap-1 text-sm text-accent font-semibold hover:underline"
            >
              {localSources ? 'GitHub' : t('appDetails.sourceCode')}
              <MdOpenInNew size={14} />
            </a>
          )}
          {localSources && (
            <button
              onClick={() => toggle('code')}
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl bg-card-2 border border-border text-sm text-white font-semibold hover:cursor-pointer"
            >
              <MdCode size={18} />
              {t('appDetails.code')}
              {panel === 'code' ? <MdExpandLess size={18} /> : <MdExpandMore size={18} />}
            </button>
          )}
          <button
            onClick={() => toggle('methods')}
            className="flex items-center gap-1 h-9 px-3 rounded-xl bg-card-2 border border-border text-sm text-white font-semibold hover:cursor-pointer"
          >
            {t('appDetails.methods', { count: methods.length })}
            {panel === 'methods' ? <MdExpandLess size={18} /> : <MdExpandMore size={18} />}
          </button>
        </div>
      </div>

      {panel === 'code' && (
        <div className="p-4 border-t border-border">
          {sources.isLoading ? (
            <p className="text-sm text-muted">{t('appDetails.loadingCode')}</p>
          ) : (
            <SourceFiles
              files={sources.data ?? {}}
              mainFile={contract.sourceFile}
              build={
                contract.compiler && contract.settings
                  ? { compiler: contract.compiler, settings: contract.settings }
                  : undefined
              }
            />
          )}
        </div>
      )}

      {panel === 'methods' && (
        <div className="grid grid-cols-2 gap-6 p-4 border-t border-border">
          <MethodGroup title={t('appDetails.read')} methods={readMethods} contract={contract} />
          <MethodGroup title={t('appDetails.write')} methods={writeMethods} contract={contract} />
        </div>
      )}
    </div>
  )
}

interface MethodGroupProps {
  title: string
  methods: MethodAbiProps[]
  contract: AppContract
}

export function MethodGroup({ title, methods, contract }: MethodGroupProps): JSX.Element {
  return (
    <div className="flex flex-col gap-2 min-w-0">
      <p className="text-muted text-xs font-bold uppercase tracking-wide">
        {title} ({methods.length})
      </p>
      {methods.map((method) => (
        <MethodItem
          key={`${method.name}-${method.inputs.length}`}
          method={method}
          contract={contract}
        />
      ))}
    </div>
  )
}

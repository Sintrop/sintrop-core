import { JSX, useContext, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { isAddress } from 'viem'
import {
  MdCheckCircle,
  MdErrorOutline,
  MdExpandLess,
  MdExpandMore,
  MdOpenInNew,
  MdVerified,
  MdWarningAmber
} from 'react-icons/md'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { SettingsContext } from '@renderer/contexts/SettingsContext'
import { Card, CopyButton, Empty, Loading, RpcErrorMessage } from '@renderer/explorer/components/ui'
import { ContractInfo, readContract } from '@renderer/lib/contractSource'
import { COMPILER_VERSION } from '@renderer/lib/solidity'
import { MethodAbiProps } from '@renderer/types/contract'
import { AppContract } from '@renderer/data/apps'
import { MethodGroup } from '../AppDetailsPage/components/Contracts/ContractItem'

export function ContractPage(): JSX.Element {
  const { t } = useTranslation()
  const { address = '' } = useParams()
  const { ipfsGatewayURL } = useContext(SettingsContext)
  const valid = isAddress(address)
  const info = useQuery({
    queryKey: ['contract', address.toLowerCase(), ipfsGatewayURL],
    queryFn: () => readContract(address, ipfsGatewayURL),
    enabled: valid,
    staleTime: Infinity,
    retry: false
  })

  if (!valid) {
    return (
      <ScreenPage pageTitle={t('contract.title')} showBack>
        <Empty>{t('contract.invalidAddress')}</Empty>
      </ScreenPage>
    )
  }

  const data = info.data
  return (
    <ScreenPage pageTitle={data?.name ?? t('contract.title')} showBack>
      <div className="flex items-center gap-2 font-mono text-sm text-gray-200 break-all">
        {data?.address ?? address} <CopyButton value={data?.address ?? address} />
        <Link
          to={`/explorer/address/${address}`}
          title={t('appDetails.openInExplorer')}
          className="text-muted hover:text-white shrink-0"
        >
          <MdOpenInNew size={15} />
        </Link>
      </div>

      {info.isLoading ? (
        <Card title={t('contract.reading')}>
          <Loading rows={3} />
        </Card>
      ) : info.isError || !data ? (
        <RpcErrorMessage onRetry={() => info.refetch()} />
      ) : data.empty ? (
        <Empty>{t('contract.empty')}</Empty>
      ) : (
        <>
          <Trust info={data} gateway={ipfsGatewayURL} onRetry={() => info.refetch()} />
          {data.abi && <Functions key={data.status} info={data} />}
          {data.sources && Object.keys(data.sources).length > 0 && <Sources info={data} />}
        </>
      )}
    </ScreenPage>
  )
}

function Badge({
  tone,
  children
}: {
  tone: 'green' | 'amber'
  children: JSX.Element[]
}): JSX.Element {
  return (
    <span
      className={`flex items-center gap-1.5 h-8 px-3 rounded-full text-sm font-semibold ${
        tone === 'green'
          ? 'bg-green-primary/15 text-accent border border-accent/30'
          : 'bg-amber-400/10 text-amber-200 border border-amber-400/30'
      }`}
    >
      {children}
    </span>
  )
}

/** Badges and the notice: what the app could confirm about this contract and who reviewed it. */
function Trust({
  info,
  gateway,
  onRetry
}: {
  info: ContractInfo
  gateway: string
  onRetry: () => void
}): JSX.Element {
  const { t } = useTranslation()

  if (info.app) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="green">
            <MdVerified size={16} />
            <span>{t('contract.badge.app')}</span>
          </Badge>
          <Badge tone="green">
            <MdCheckCircle size={16} />
            <span>{t('contract.badge.verified')}</span>
          </Badge>
        </div>
        <p className="text-sm text-gray-300">
          {t('contract.appNotice', { name: info.app.name })}{' '}
          <Link to={`/apps/${info.app.slug}`} className="text-accent font-semibold hover:underline">
            {t('contract.openApp', { name: info.app.name })}
          </Link>
        </p>
      </div>
    )
  }

  const verified = info.status === 'verified'
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {verified ? (
          <Badge tone="green">
            <MdCheckCircle size={16} />
            <span>{t('contract.badge.verified')}</span>
          </Badge>
        ) : (
          <Badge tone="amber">
            <MdErrorOutline size={16} />
            <span>{t('contract.badge.unverified')}</span>
          </Badge>
        )}
        <Badge tone="amber">
          <MdWarningAmber size={16} />
          <span>{t('contract.badge.notReviewed')}</span>
        </Badge>
      </div>

      {!verified && info.status && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-gray-200">
            {t(`contract.status.${info.status}`, {
              compiler: info.compiler,
              version: COMPILER_VERSION,
              gateway
            })}
          </p>
          {(info.status === 'unavailable' || info.status === 'checkFailed') && (
            <button
              onClick={onRetry}
              className="h-9 px-4 rounded-xl bg-card-2 border border-border text-sm text-white font-semibold hover:cursor-pointer"
            >
              {t('contract.retry')}
            </button>
          )}
        </div>
      )}

      <div className="flex gap-3 p-4 rounded-xl bg-amber-400/10 border border-amber-400/30 text-sm text-amber-100">
        <MdWarningAmber size={20} className="text-amber-300 shrink-0" />
        <p>{verified ? t('contract.notice.verified') : t('contract.notice.unverified')}</p>
      </div>
    </div>
  )
}

function Functions({ info }: { info: ContractInfo }): JSX.Element {
  const { t } = useTranslation()
  const contract: AppContract = info.app?.contract ?? {
    name: info.name ?? '',
    address: info.address,
    abi: info.abi,
    version: '',
    deployedAt: null,
    sourceUrl: null
  }
  const methods = ((contract.abi ?? []) as MethodAbiProps[]).filter(
    (item) => item.type === 'function' && item.name
  )
  const read = methods.filter((item) => ['view', 'pure'].includes(item.stateMutability))
  const write = methods.filter((item) => !['view', 'pure'].includes(item.stateMutability))
  // the functions of a code that does not match its sources may not do what their names say
  const [revealed, setRevealed] = useState(info.status !== 'mismatch')

  return (
    <Card
      title={t('contract.functions')}
      action={t('appDetails.methods', { count: methods.length })}
    >
      {methods.length === 0 ? (
        <Empty>{t('contract.noFunctions')}</Empty>
      ) : !revealed ? (
        <div className="flex flex-col items-start gap-3 py-4">
          <p className="text-sm text-gray-300">{t('contract.functionsHidden')}</p>
          <button
            onClick={() => setRevealed(true)}
            className="h-9 px-4 rounded-xl bg-card-2 border border-border text-sm text-white font-semibold hover:cursor-pointer"
          >
            {t('contract.showFunctions')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 py-4">
          <MethodGroup title={t('appDetails.read')} methods={read} contract={contract} />
          <MethodGroup title={t('appDetails.write')} methods={write} contract={contract} />
        </div>
      )}
    </Card>
  )
}

function Sources({ info }: { info: ContractInfo }): JSX.Element {
  const { t } = useTranslation()
  const files = Object.entries(info.sources ?? {})
  const [open, setOpen] = useState<string | undefined>(info.file)

  return (
    <Card title={t('contract.sourceCode')} action={t('contract.files', { count: files.length })}>
      <div className="flex flex-col gap-3 py-3">
        {info.compiler && info.settings && (
          <p className="text-xs text-muted">
            {t('contract.compiledWith', {
              compiler: info.compiler,
              optimizer: info.settings.optimizer
                ? t('contract.optimizerOn', { runs: info.settings.runs })
                : t('contract.optimizerOff'),
              evm: info.settings.evmVersion ?? '-'
            })}
          </p>
        )}
        {info.metadataCid && (
          <p className="text-xs text-muted break-all">
            {t('contract.metadataOnIpfs')} <span className="font-mono">{info.metadataCid}</span>
          </p>
        )}
        <div className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {files.map(([path, content]) => (
            <div key={path} className="flex flex-col">
              <button
                onClick={() => setOpen(open === path ? undefined : path)}
                className="flex items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:cursor-pointer"
              >
                <span
                  className={`font-mono ${path === info.file ? 'text-white' : 'text-gray-300'}`}
                >
                  {path}
                </span>
                {open === path ? <MdExpandLess size={18} /> : <MdExpandMore size={18} />}
              </button>
              {open === path && (
                <pre className="max-h-[520px] overflow-auto px-3 pb-3 text-xs text-gray-200 whitespace-pre">
                  {content}
                </pre>
              )}
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}

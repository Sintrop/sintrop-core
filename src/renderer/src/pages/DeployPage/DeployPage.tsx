import { ChangeEvent, JSX, useContext, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Abi, AbiParameter, encodeDeployData, getAddress, Hex } from 'viem'
import { useAccount, useConnect, useWaitForTransactionReceipt } from 'wagmi'
import { useNavigate } from 'react-router-dom'
import {
  MdCheckCircle,
  MdClose,
  MdError,
  MdUploadFile,
  MdFolderOpen,
  MdWarningAmber
} from 'react-icons/md'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { TransactionLoading } from '@renderer/components/TransactionLoading/TransactionLoading'
import { useDeployContract } from '@renderer/hooks/useSintropTransaction'
import { sintrop } from '@renderer/chains/sintrop'
import { Card, CopyRow } from '@renderer/explorer/components/ui'
import { SettingsContext } from '@renderer/contexts/SettingsContext'
import {
  IpfsPublication,
  keepLocally,
  publishSources,
  rememberPublished
} from '@renderer/lib/contractSource'
import {
  codeSize,
  compile,
  CompiledContract,
  CompileResult,
  CompileSettings,
  COMPILER_VERSION,
  DEFAULT_SETTINGS,
  EVM_VERSIONS,
  MAX_CODE_SIZE,
  parseArgument,
  verifyBytecode
} from '@renderer/lib/solidity'

const input =
  'w-full h-10 px-3 rounded-xl bg-card-2 border border-border text-white outline-none placeholder:text-muted focus:border-accent/50'
const primary =
  'h-10 px-4 rounded-xl bg-green-primary hover:bg-green-hover text-white text-sm font-semibold hover:cursor-pointer disabled:opacity-40 disabled:cursor-default'
const secondary =
  'flex items-center gap-2 h-10 px-4 rounded-xl bg-card-2 border border-border text-white text-sm font-semibold hover:cursor-pointer disabled:opacity-40 disabled:cursor-default'

type Verification = 'match' | 'mismatch' | 'empty' | 'checking' | 'error'

type IpfsState =
  | { state: 'idle' }
  | { state: 'uploading' }
  | { state: 'done'; publication: IpfsPublication }
  | { state: 'failed'; error: string; data: Hex }
  | { state: 'skipped' }

/** Reads the chosen .sol files; a folder keeps its paths without the top folder name. */
async function readFiles(list: FileList | null): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const file of Array.from(list ?? [])) {
    if (!file.name.endsWith('.sol')) continue
    const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath
    const path = relative ? relative.split('/').slice(1).join('/') : file.name
    out[path] = await file.text()
  }
  return out
}

function VerificationResult({ status }: { status?: Verification }): JSX.Element | null {
  const { t } = useTranslation()
  if (!status) return null
  if (status === 'checking') return <p className="text-sm text-muted">{t('deploy.verifying')}</p>
  const ok = status === 'match'
  return (
    <p
      className={`flex items-center gap-2 text-sm font-semibold ${ok ? 'text-accent' : 'text-red-300'}`}
    >
      {ok ? <MdCheckCircle size={18} /> : <MdError size={18} />}
      {t(`deploy.verification.${status}`)}
    </p>
  )
}

function ConstructorForm({
  params,
  values,
  onChange
}: {
  params: readonly AbiParameter[]
  values: string[]
  onChange: (values: string[]) => void
}): JSX.Element {
  const { t } = useTranslation()
  if (params.length === 0)
    return <p className="text-sm text-muted">{t('deploy.noConstructorArgs')}</p>
  return (
    <div className="flex flex-col gap-3">
      {params.map((param, i) => (
        <label key={i} className="flex flex-col gap-1.5">
          <span className="text-sm text-gray-300">
            {param.name || `#${i}`}{' '}
            <span className="font-mono text-xs text-muted">{param.type}</span>
          </span>
          <input
            className={input}
            value={values[i] ?? ''}
            spellCheck={false}
            placeholder={
              param.type.endsWith(']') || param.type.startsWith('tuple')
                ? t('deploy.jsonPlaceholder')
                : param.type === 'address'
                  ? '0x...'
                  : param.type === 'bool'
                    ? 'true / false'
                    : param.type
            }
            onChange={(e) => {
              const next = [...values]
              next[i] = e.target.value
              onChange(next)
            }}
          />
        </label>
      ))}
    </div>
  )
}

export function DeployPage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const { isConnected } = useAccount()
  const { connect, connectors } = useConnect()
  const navigate = useNavigate()
  const { ipfsApiUrl } = useContext(SettingsContext)
  const [sources, setSources] = useState<Record<string, string>>({})
  const [settings, setSettings] = useState<CompileSettings>(DEFAULT_SETTINGS)
  const [compiling, setCompiling] = useState(false)
  const [result, setResult] = useState<CompileResult>()
  const [compileError, setCompileError] = useState<string>()
  const [selected, setSelected] = useState<string>()
  const [args, setArgs] = useState<string[]>([])
  const [argsError, setArgsError] = useState<string>()
  const [showTx, setShowTx] = useState(false)
  const [ipfs, setIpfs] = useState<IpfsState>({ state: 'idle' })
  const [existing, setExisting] = useState('')
  const [existingVerification, setExistingVerification] = useState<Verification>()
  const [version, setVersion] = useState('v1')
  const [savedTo, setSavedTo] = useState<string | null>()
  const deployTx = useDeployContract()
  const receipt = useWaitForTransactionReceipt({ hash: deployTx.data })

  const contract: CompiledContract | undefined = result?.contracts.find(
    (c) => `${c.file}:${c.name}` === selected
  )
  const constructor = contract?.abi.find(
    (item) => (item as { type: string }).type === 'constructor'
  ) as { inputs: readonly AbiParameter[] } | undefined
  const constructorParams = constructor?.inputs ?? []
  const errors = result?.messages.filter((m) => m.severity === 'error') ?? []
  const warnings = result?.messages.filter((m) => m.severity !== 'error') ?? []
  const deployedAddress = receipt.data?.contractAddress ?? undefined
  const size = contract ? codeSize(contract.deployedBytecode) : 0
  const deployedName = contract?.name

  useEffect(() => {
    if (deployedAddress && deployedName) {
      rememberPublished({
        address: getAddress(deployedAddress),
        name: deployedName,
        publishedAt: new Date().toISOString()
      })
    }
  }, [deployedAddress, deployedName])

  async function addFiles(e: ChangeEvent<HTMLInputElement>): Promise<void> {
    const files = await readFiles(e.target.files)
    e.target.value = ''
    setSources((current) => ({ ...current, ...files }))
    setResult(undefined)
  }

  function removeFile(path: string): void {
    setSources((current) => {
      const next = { ...current }
      delete next[path]
      return next
    })
    setResult(undefined)
  }

  async function runCompile(): Promise<void> {
    setCompiling(true)
    setCompileError(undefined)
    setIpfs({ state: 'idle' })
    setSavedTo(undefined)
    try {
      const output = await compile(sources, settings)
      setResult(output)
      const first = output.contracts[output.contracts.length - 1]
      setSelected(first ? `${first.file}:${first.name}` : undefined)
      setArgs([])
    } catch (error) {
      setCompileError(error instanceof Error ? error.message : String(error))
    } finally {
      setCompiling(false)
    }
  }

  async function publish(): Promise<void> {
    if (!contract || !result) return
    setArgsError(undefined)
    let parsed: unknown[]
    try {
      parsed = constructorParams.map((param, i) => parseArgument(param, args[i] ?? ''))
    } catch (error) {
      setArgsError(error instanceof Error ? error.message : String(error))
      return
    }
    const data = encodeDeployData({
      abi: contract.abi as Abi,
      bytecode: contract.bytecode as Hex,
      args: parsed
    })
    setSavedTo(undefined)
    // the metadata and sources go to IPFS first, so anyone can read the code from the address
    setIpfs({ state: 'uploading' })
    try {
      const publication = await publishSources(contract, result.sources, ipfsApiUrl)
      setIpfs({ state: 'done', publication })
    } catch (error) {
      setIpfs({
        state: 'failed',
        error: error instanceof Error ? error.message : String(error),
        data
      })
      return
    }
    send(data)
  }

  /** Sends the sources of the published contract to IPFS, also after the deploy. */
  async function uploadSources(): Promise<void> {
    if (!contract || !result) return
    setIpfs({ state: 'uploading' })
    try {
      setIpfs({
        state: 'done',
        publication: await publishSources(contract, result.sources, ipfsApiUrl)
      })
    } catch (error) {
      setIpfs({
        state: 'failed',
        error: error instanceof Error ? error.message : String(error),
        data: '0x'
      })
    }
  }

  function send(data: Hex): void {
    setShowTx(true)
    deployTx.deploy(data)
  }

  async function verify(address: string, set: (v: Verification) => void): Promise<void> {
    if (!contract) return
    set('checking')
    try {
      set(await verifyBytecode(address, contract))
    } catch {
      set('error')
    }
  }

  async function saveDeployment(): Promise<void> {
    if (!contract || !deployedAddress || !receipt.data) return
    const deployment = {
      name: contract.name,
      version,
      network: 'mainnet',
      chainId: sintrop.id,
      address: getAddress(deployedAddress),
      deployedAt: new Date().toISOString().slice(0, 10),
      blockNumber: Number(receipt.data.blockNumber),
      transactionHash: receipt.data.transactionHash,
      compiler: COMPILER_VERSION,
      settings,
      ...(contract.usesOpenZeppelin ? { libraries: { '@openzeppelin/contracts': '5.4.0' } } : {}),
      source: contract.file,
      abi: contract.abi
    }
    setSavedTo(
      await window.api.saveDeployment({ name: contract.name, version, deployment, sources })
    )
  }

  const fileNames = Object.keys(sources).sort()

  return (
    <ScreenPage pageTitle={t('deploy.title')} subtitle={t('deploy.subtitle')} showBack>
      <Card title={t('deploy.filesTitle')}>
        <div className="flex flex-col gap-3 py-3">
          <p className="text-sm text-gray-300">{t('deploy.filesHint')}</p>
          <div className="flex gap-2">
            <label className={secondary}>
              <MdUploadFile size={18} />
              {t('deploy.addFiles')}
              <input type="file" accept=".sol" multiple className="hidden" onChange={addFiles} />
            </label>
            <label className={secondary}>
              <MdFolderOpen size={18} />
              {t('deploy.addFolder')}
              {/* @ts-expect-error webkitdirectory is supported by Chromium */}
              <input type="file" webkitdirectory="" className="hidden" onChange={addFiles} />
            </label>
          </div>
          {fileNames.length > 0 && (
            <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
              {fileNames.map((name) => (
                <li key={name} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span className="font-mono text-gray-200">{name}</span>
                  <button
                    onClick={() => removeFile(name)}
                    className="text-muted hover:text-white hover:cursor-pointer"
                  >
                    <MdClose size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>

      <Card title={t('deploy.settingsTitle')} action={`solc ${COMPILER_VERSION}`}>
        <div className="flex flex-wrap items-end gap-4 py-3">
          <label className="flex items-center gap-2 h-10 text-sm text-gray-200">
            <input
              type="checkbox"
              checked={settings.optimizer}
              onChange={(e) => setSettings({ ...settings, optimizer: e.target.checked })}
              className="accent-green-600 w-4 h-4"
            />
            {t('deploy.optimizer')}
          </label>
          <label className="flex flex-col gap-1.5 w-32">
            <span className="text-xs text-muted">{t('deploy.runs')}</span>
            <input
              className={input}
              value={settings.runs}
              disabled={!settings.optimizer}
              onChange={(e) =>
                setSettings({ ...settings, runs: Number(e.target.value.replace(/\D/g, '')) || 0 })
              }
            />
          </label>
          <label className="flex flex-col gap-1.5 w-40">
            <span className="text-xs text-muted">EVM</span>
            <select
              className={input}
              value={settings.evmVersion}
              onChange={(e) => setSettings({ ...settings, evmVersion: e.target.value })}
            >
              {EVM_VERSIONS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <button
            className={primary}
            disabled={fileNames.length === 0 || compiling}
            onClick={runCompile}
          >
            {compiling ? t('deploy.compiling') : t('deploy.compile')}
          </button>
        </div>
        <p className="pb-3 text-xs text-muted">{t('deploy.settingsHint')}</p>
      </Card>

      {compileError && <p className="text-red-300 text-sm">{compileError}</p>}

      {result && (
        <Card
          title={t('deploy.resultTitle')}
          action={
            errors.length > 0
              ? t('deploy.errorsCount', { count: errors.length })
              : t('deploy.compiled', { count: result.contracts.length })
          }
        >
          <div className="flex flex-col gap-3 py-3">
            {[...errors, ...warnings].map((message, i) => (
              <pre
                key={i}
                className={`whitespace-pre-wrap break-words rounded-xl p-3 text-xs ${
                  message.severity === 'error'
                    ? 'bg-red-400/10 text-red-200'
                    : 'bg-amber-400/10 text-amber-100'
                }`}
              >
                {message.formattedMessage}
              </pre>
            ))}
            {errors.length === 0 && result.contracts.length > 0 && (
              <>
                <label className="flex flex-col gap-1.5">
                  <span className="text-sm text-gray-300">{t('deploy.contract')}</span>
                  <select
                    className={input}
                    value={selected}
                    onChange={(e) => {
                      setSelected(e.target.value)
                      setArgs([])
                      setIpfs({ state: 'idle' })
                      setExistingVerification(undefined)
                    }}
                  >
                    {result.contracts.map((item) => (
                      <option key={`${item.file}:${item.name}`} value={`${item.file}:${item.name}`}>
                        {item.name} ({item.file})
                      </option>
                    ))}
                  </select>
                </label>
                {contract && (
                  <p className={`text-xs ${size > MAX_CODE_SIZE ? 'text-red-300' : 'text-muted'}`}>
                    {t('deploy.codeSize', {
                      size: new Intl.NumberFormat(i18n.language).format(size),
                      max: new Intl.NumberFormat(i18n.language).format(MAX_CODE_SIZE)
                    })}
                  </p>
                )}
              </>
            )}
          </div>
        </Card>
      )}

      {contract && errors.length === 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
          <Card title={t('deploy.publishTitle', { name: contract.name })}>
            <div className="flex flex-col gap-4 py-3">
              <ConstructorForm params={constructorParams} values={args} onChange={setArgs} />
              {argsError && <p className="text-red-300 text-sm">{argsError}</p>}
              <p className="text-xs text-muted">{t('deploy.publishHint')}</p>
              {isConnected ? (
                <button
                  className={primary}
                  disabled={size > MAX_CODE_SIZE || ipfs.state === 'uploading'}
                  onClick={publish}
                >
                  {ipfs.state === 'uploading' ? t('deploy.uploadingSources') : t('deploy.publish')}
                </button>
              ) : (
                <button className={primary} onClick={() => connect({ connector: connectors[0] })}>
                  {t('header.connectWallet')}
                </button>
              )}

              {ipfs.state === 'failed' && !deployedAddress && (
                <div className="flex flex-col gap-3 p-4 rounded-xl bg-amber-400/10 border border-amber-400/30">
                  <p className="flex gap-2 text-sm text-amber-100">
                    <MdWarningAmber size={18} className="text-amber-300 shrink-0" />
                    {t('deploy.ipfsFailed', { error: ipfs.error })}
                  </p>
                  <div className="flex gap-2">
                    <button className={secondary} onClick={publish}>
                      {t('deploy.tryAgain')}
                    </button>
                    <button
                      className={secondary}
                      onClick={() => {
                        const data = ipfs.data
                        if (contract && result) keepLocally(contract, result.sources)
                        setIpfs({ state: 'skipped' })
                        send(data)
                      }}
                    >
                      {t('deploy.publishWithoutSources')}
                    </button>
                  </div>
                </div>
              )}

              {deployedAddress && (
                <div className="flex flex-col gap-3 pt-3 border-t border-border">
                  <p className="flex items-center gap-2 text-sm text-white font-semibold">
                    <MdCheckCircle size={18} className="text-accent" />
                    {t('deploy.published')}
                  </p>
                  <p className="text-xs text-muted">{t('deploy.copyAddressHint')}</p>
                  <CopyRow value={getAddress(deployedAddress)} mono />
                  <button
                    className={primary}
                    onClick={() => navigate(`/contract/${getAddress(deployedAddress)}`)}
                  >
                    {t('deploy.openContract')}
                  </button>
                  {ipfs.state === 'done' && ipfs.publication.problems.length === 0 && (
                    <p className="text-xs text-muted">{t('deploy.sourcesPublished')}</p>
                  )}
                  {ipfs.state === 'done' && ipfs.publication.problems.length > 0 && (
                    <p className="flex gap-2 text-xs text-amber-100">
                      <MdWarningAmber size={16} className="text-amber-300 shrink-0" />
                      {t('deploy.sourcesProblems', {
                        files: ipfs.publication.problems.join(', ')
                      })}
                    </p>
                  )}
                  {(ipfs.state === 'skipped' || ipfs.state === 'failed') && (
                    <div className="flex flex-col items-start gap-2">
                      <p className="flex gap-2 text-xs text-amber-100">
                        <MdWarningAmber size={16} className="text-amber-300 shrink-0" />
                        {ipfs.state === 'failed'
                          ? t('deploy.ipfsFailed', { error: ipfs.error })
                          : t('deploy.sourcesSkipped')}
                      </p>
                      <button className={secondary} onClick={uploadSources}>
                        {t('deploy.uploadSources')}
                      </button>
                    </div>
                  )}
                  {ipfs.state === 'uploading' && (
                    <p className="text-xs text-muted">{t('deploy.uploadingSources')}</p>
                  )}
                  <div className="flex items-end gap-2">
                    <label className="flex flex-col gap-1.5 w-28">
                      <span className="text-xs text-muted">{t('deploy.version')}</span>
                      <input
                        className={input}
                        value={version}
                        onChange={(e) => setVersion(e.target.value.trim() || 'v1')}
                      />
                    </label>
                    <button className={secondary} onClick={saveDeployment}>
                      {t('deploy.saveDeployment')}
                    </button>
                  </div>
                  {savedTo && (
                    <div className="flex flex-col gap-1.5">
                      <p className="text-xs text-muted">{t('deploy.savedTo')}</p>
                      <CopyRow value={savedTo} mono />
                    </div>
                  )}
                  <p className="text-xs text-muted">{t('deploy.prHint')}</p>
                </div>
              )}
            </div>
          </Card>

          <Card title={t('deploy.verifyTitle')}>
            <div className="flex flex-col gap-3 py-3">
              <p className="text-sm text-gray-300">
                {t('deploy.verifyHint', { name: contract.name })}
              </p>
              <input
                className={input}
                value={existing}
                onChange={(e) => setExisting(e.target.value)}
                placeholder="0x..."
                spellCheck={false}
              />
              <div className="flex items-center gap-3">
                <button
                  className={secondary}
                  disabled={!/^0x[0-9a-fA-F]{40}$/.test(existing.trim())}
                  onClick={() => verify(existing.trim(), setExistingVerification)}
                >
                  {t('deploy.verify')}
                </button>
                <VerificationResult status={existingVerification} />
              </div>
            </div>
          </Card>
        </div>
      )}

      {showTx && (
        <TransactionLoading
          close={() => setShowTx(false)}
          ok={() => setShowTx(false)}
          isError={deployTx.isError || receipt.isError}
          errorMessage={deployTx.error?.message ?? receipt.error?.message ?? ''}
          isPending={deployTx.isPending}
          isSuccess={receipt.isSuccess}
          loading={receipt.isLoading}
          transactionHash={deployTx.data}
        />
      )}
    </ScreenPage>
  )
}

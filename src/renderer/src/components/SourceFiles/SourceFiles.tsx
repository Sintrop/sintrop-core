import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MdExpandLess, MdExpandMore } from 'react-icons/md'

export interface CompilerInfo {
  compiler: string
  settings: { optimizer: boolean; runs: number; evmVersion?: string }
}

interface Props {
  /** path => source code, shown in this order */
  files: Record<string, string>
  /** file of the contract itself, opened first */
  mainFile?: string
  build?: CompilerInfo
  metadataCid?: string
}

/** Source files of a contract, each one opened in place, with the compiler used. */
export function SourceFiles({ files, mainFile, build, metadataCid }: Props): JSX.Element {
  const { t } = useTranslation()
  const [open, setOpen] = useState<string | undefined>(mainFile ?? Object.keys(files)[0])

  return (
    <div className="flex flex-col gap-3">
      {build && (
        <p className="text-xs text-muted">
          {t('contract.compiledWith', {
            compiler: build.compiler,
            optimizer: build.settings.optimizer
              ? t('contract.optimizerOn', { runs: build.settings.runs })
              : t('contract.optimizerOff'),
            evm: build.settings.evmVersion ?? '-'
          })}
        </p>
      )}
      {metadataCid && (
        <p className="text-xs text-muted break-all">
          {t('contract.metadataOnIpfs')} <span className="font-mono">{metadataCid}</span>
        </p>
      )}
      <div className="flex flex-col divide-y divide-border rounded-xl border border-border">
        {Object.entries(files).map(([path, content]) => (
          <div key={path} className="flex flex-col min-w-0">
            <button
              onClick={() => setOpen(open === path ? undefined : path)}
              className="flex items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:cursor-pointer"
            >
              <span
                className={`font-mono break-all ${path === mainFile ? 'text-white' : 'text-gray-300'}`}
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
  )
}

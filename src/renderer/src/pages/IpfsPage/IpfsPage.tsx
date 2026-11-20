/* eslint-disable @typescript-eslint/ban-ts-comment */
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { useSettingsContext } from '@renderer/hooks/useSettingsContext'
import { uploadToIpfs } from '@renderer/services/ipfs'
import { ChangeEvent, JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FaRegCopy } from 'react-icons/fa'

export function IpfsPage(): JSX.Element {
  const { ipfsApiUrl, ipfsGatewayURL } = useSettingsContext()
  const { t } = useTranslation()
  const [file, setFile] = useState<FileList>()
  const [loading, setLoading] = useState(false)
  const [hash, setHash] = useState('')

  function fileChanged(e: ChangeEvent<HTMLInputElement>): void {
    if (e.target.files) {
      setFile(e.target.files)
    }
  }

  function handleSelectFile(): void {
    const input = document.querySelector('#input-file')
    if (input) {
      //@ts-ignore
      input.click()
    }
  }

  function handleCopyHash(): void {
    navigator.clipboard.writeText(hash)
    alert(t('ipfs.hashCopiedToClipboard'))
  }

  function handleCopyUrl(): void {
    navigator.clipboard.writeText(`${ipfsGatewayURL}/ipfs/${hash}`)
    alert(t('ipfs.urlCopiedToClipboard'))
  }

  async function handleUpload(): Promise<void> {
    if (!file || file.length === 0) return
    setHash('')
    setLoading(true)
    const response = await uploadToIpfs({ file: file[0], ipfsApiUrl })
    if (response.success) {
      setHash(response.hash)
    } else {
      alert(t('ipfs.errorOnUploadFile'))
    }
    setLoading(false)
  }

  return (
    <ScreenPage pageTitle="IPFS" subtitle={t('ipfs.uploadFileToIPFS')}>
      <div className="p-6 rounded-2xl bg-card-1 border border-border max-w-[640px] gap-5 flex flex-col">
        <p className="text-gray-200">{t('ipfs.description')}</p>
        <div className="flex items-center gap-5">
          <button
            className="px-4 h-10 rounded-xl w-fit bg-card-2 border border-border text-white text-sm font-semibold hover:cursor-pointer"
            onClick={handleSelectFile}
          >
            {t('ipfs.selectFile')}
          </button>
          <input
            id="input-file"
            type="file"
            onChange={fileChanged}
            className="hidden"
            accept="image/*, application/pdf"
          />

          {file && <>{file?.length > 0 && <p className="text-white">{file[0].name}</p>}</>}
        </div>

        <button
          className="flex items-center justify-center bg-green-primary hover:bg-green-hover rounded-xl text-white font-semibold h-10 hover:cursor-pointer disabled:cursor-default disabled:opacity-40 w-[240px]"
          onClick={handleUpload}
          disabled={!file || file.length === 0 || loading}
        >
          {loading ? (
            <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
          ) : (
            t('ipfs.upload')
          )}
        </button>

        {hash !== '' && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-1">
              <p className="text-white">HASH: </p>
              <p className="text-white font-semibold max-w-[80%] truncate text-ellipsis">{hash}</p>
              <button className="hover:cursor-pointer ml-5" onClick={handleCopyHash}>
                <FaRegCopy size={18} color="white" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <p className="text-white">URL: </p>
              <p className="text-white font-semibold max-w-[80%] truncate text-ellipsis">
                {ipfsGatewayURL}/ipfs/{hash}
              </p>
              <button className="hover:cursor-pointer ml-5" onClick={handleCopyUrl}>
                <FaRegCopy size={18} color="white" />
              </button>
            </div>
          </div>
        )}
      </div>
    </ScreenPage>
  )
}

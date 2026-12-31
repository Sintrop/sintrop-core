import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { QRCode } from 'react-qrcode-logo'
import { parseUnits } from 'viem'
import { MdCheck, MdClose, MdContentCopy, MdDownload, MdFullscreen, MdLink } from 'react-icons/md'
import { sintrop } from '@renderer/chains/sintrop'
import { rcToken } from '@renderer/explorer/lib/protocol'
import { Card, CopyRow } from '@renderer/explorer/components/ui'
import ImageSIN from '@renderer/assets/images/icon-chain.png'

type Token = 'SIN' | 'RC'

/**
 * Payment request in the EIP-681 format read by wallets such as MetaMask:
 * SIN as a plain value transfer, RC as a call to transfer() of the token.
 */
function paymentUri(token: Token, address: string, amount?: bigint): string {
  if (token === 'RC' && rcToken) {
    const value = amount ? `&uint256=${amount.toString()}` : ''
    return `ethereum:${rcToken.address}@${sintrop.id}/transfer?address=${address}${value}`
  }
  return `ethereum:${address}@${sintrop.id}${amount ? `?value=${amount.toString()}` : ''}`
}

const QR_ID = 'payment-qr'

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })
}

/** A shareable card: title, amount, the QR code and the address, as a PNG. */
async function paymentImage(
  title: string,
  amount: string | null,
  address: string,
  hint: string
): Promise<Blob> {
  const qr = document.getElementById(QR_ID) as HTMLCanvasElement | null
  if (!qr) throw new Error('QR not rendered')
  const qrImage = await loadImage(qr.toDataURL('image/png'))

  const width = 640
  const height = amount ? 860 : 800
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#0f1412'
  ctx.font = '600 26px system-ui, sans-serif'
  ctx.fillText(title, width / 2, 70)
  let y = 100
  if (amount) {
    ctx.font = '700 44px system-ui, sans-serif'
    ctx.fillText(amount, width / 2, 150)
    y = 180
  }
  ctx.drawImage(qrImage, (width - 480) / 2, y, 480, 480)
  ctx.font = '500 17px ui-monospace, monospace'
  ctx.fillText(address, width / 2, y + 530)
  ctx.fillStyle = '#5b6660'
  ctx.font = '15px system-ui, sans-serif'
  ctx.fillText(hint, width / 2, y + 570)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('png'))), 'image/png')
  )
}

function parseAmount(value: string): bigint | undefined {
  try {
    const amount = value.trim() ? parseUnits(value.trim().replace(',', '.'), 18) : undefined
    return amount && amount > 0n ? amount : undefined
  } catch {
    return undefined
  }
}

export function ReceiveCard({ address }: { address: string }): JSX.Element {
  const { t, i18n } = useTranslation()
  const [token, setToken] = useState<Token>('SIN')
  const [value, setValue] = useState('')
  const [fullscreen, setFullscreen] = useState(false)
  const amount = parseAmount(value)
  const invalid = value.trim() !== '' && amount === undefined
  const uri = paymentUri(token, address, amount)
  const amountText = amount
    ? `${Intl.NumberFormat(i18n.language, { maximumFractionDigits: 18 }).format(Number(value.replace(',', '.')))} ${token}`
    : null

  const [copied, setCopied] = useState<'image' | 'link' | null>(null)
  const [copyFailed, setCopyFailed] = useState(false)
  const title = t('myTokens.payWith', { token })

  function flash(kind: 'image' | 'link'): void {
    setCopied(kind)
    setTimeout(() => setCopied(null), 1500)
  }

  async function download(): Promise<void> {
    const blob = await paymentImage(title, amountText, address, t('myTokens.networkHint'))
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `sintrop-${token.toLowerCase()}-${address.slice(2, 8)}.png`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  async function copyImage(): Promise<void> {
    setCopyFailed(false)
    try {
      const blob = await paymentImage(title, amountText, address, t('myTokens.networkHint'))
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      flash('image')
    } catch {
      setCopyFailed(true)
    }
  }

  function copyLink(): void {
    navigator.clipboard.writeText(uri)
    flash('link')
  }

  const action =
    'flex items-center gap-1.5 h-9 px-3 rounded-xl bg-card-2 border border-border text-sm text-white font-semibold hover:cursor-pointer'

  const qr = (size: number, id?: string): JSX.Element => (
    <div className="p-3 rounded-2xl bg-white w-fit">
      <QRCode
        id={id}
        value={uri}
        size={size}
        quietZone={0}
        logoImage={ImageSIN}
        logoWidth={size * 0.18}
        logoPadding={4}
        removeQrCodeBehindLogo
        ecLevel="M"
      />
    </div>
  )

  return (
    <Card title={t('myTokens.receive')}>
      <div className="flex flex-col gap-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex p-1 rounded-xl bg-bg border border-border w-fit">
            {(['SIN', 'RC'] as Token[]).map((item) => (
              <button
                key={item}
                onClick={() => setToken(item)}
                className={`px-5 h-8 rounded-lg text-sm font-bold hover:cursor-pointer ${token === item ? 'bg-card-3 text-white' : 'text-muted'}`}
              >
                {item}
              </button>
            ))}
          </div>
          <button
            onClick={() => setFullscreen(true)}
            className="flex items-center gap-1 h-9 px-3 rounded-xl bg-card-2 border border-border text-sm text-white font-semibold hover:cursor-pointer"
          >
            <MdFullscreen size={18} />
            {t('myTokens.showToCustomer')}
          </button>
        </div>

        <div className="flex gap-4 items-start">
          {qr(150)}
          {/* sharper copy used for the downloaded and copied image */}
          <div className="hidden">{qr(480, QR_ID)}</div>
          <div className="flex flex-col gap-2 flex-1 min-w-0">
            <p className="text-sm text-gray-200">{t('myTokens.receiveQrHint', { token })}</p>
            <input
              className="h-10 rounded-xl px-4 bg-card-2 border border-border text-white placeholder:text-muted outline-none focus:border-accent/50"
              placeholder={t('myTokens.requestAmount', { token })}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              inputMode="decimal"
            />
            {invalid && <p className="text-red-300 text-sm">{t('myTokens.invalidAmount')}</p>}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={download} className={action}>
            <MdDownload size={16} />
            {t('myTokens.downloadQr')}
          </button>
          <button onClick={copyImage} className={action}>
            {copied === 'image' ? (
              <MdCheck size={16} className="text-accent" />
            ) : (
              <MdContentCopy size={15} />
            )}
            {t('myTokens.copyQr')}
          </button>
          <button onClick={copyLink} className={action}>
            {copied === 'link' ? (
              <MdCheck size={16} className="text-accent" />
            ) : (
              <MdLink size={16} />
            )}
            {t('myTokens.copyLink')}
          </button>
        </div>

        {copyFailed && <p className="text-red-300 text-sm">{t('myTokens.copyFailed')}</p>}

        <CopyRow value={address} mono />
        <p className="text-xs text-muted">{t('myTokens.networkHint')}</p>
      </div>

      {fullscreen && (
        <div className="fixed inset-0 z-30 bg-bg flex flex-col items-center justify-center gap-6 p-10">
          <button
            onClick={() => setFullscreen(false)}
            className="absolute top-6 right-6 w-10 h-10 rounded-xl bg-card-1 border border-border flex items-center justify-center text-white hover:cursor-pointer"
          >
            <MdClose size={22} />
          </button>
          <p className="text-muted">{title}</p>
          {amountText && <p className="text-white text-4xl font-bold">{amountText}</p>}
          {qr(360)}
          <p className="font-mono text-sm text-gray-200">{address}</p>
          <p className="text-xs text-muted max-w-[420px] text-center">
            {t('myTokens.networkHint')}
          </p>
        </div>
      )}
    </Card>
  )
}

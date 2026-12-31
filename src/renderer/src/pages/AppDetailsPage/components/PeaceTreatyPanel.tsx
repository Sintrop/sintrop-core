import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Abi } from 'viem'
import { useAccount } from 'wagmi'
import { MdCheckCircle } from 'react-icons/md'
import { useLatestBlock } from '@renderer/explorer/hooks'
import { getBlockTimestamps } from '@renderer/explorer/lib/chain'
import { Card, Empty, Loading, RpcErrorMessage, Stat } from '@renderer/explorer/components/ui'
import { AddressLink, Age } from '@renderer/explorer/components/links'
import {
  getOwnSignature,
  getSignatories,
  getTreatyTotals,
  MAX_MESSAGE_LENGTH,
  peaceTreaty
} from '@renderer/services/peaceTreaty'
import { useTx } from '@renderer/sinswap/hooks'
import { openWalletChooser } from '@renderer/wallet/chooserStore'

const PAGE = 10
const SECONDS_PER_BLOCK = 13
const button =
  'h-11 px-5 rounded-xl bg-green-primary hover:bg-green-hover text-white text-sm font-semibold hover:cursor-pointer disabled:opacity-40 disabled:cursor-default'

/** The pledge, the signature of the connected wallet and everyone who signed. */
export function PeaceTreatyPanel(): JSX.Element {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const { address, isConnected } = useAccount()
  const block = useLatestBlock()
  const [message, setMessage] = useState('')
  const [visible, setVisible] = useState(PAGE)
  const tx = useTx(() => {
    setMessage('')
    queryClient.invalidateQueries({ queryKey: ['peaceTreaty'] })
  })

  const totals = useQuery({
    queryKey: ['peaceTreaty', 'totals', block],
    queryFn: getTreatyTotals,
    placeholderData: keepPreviousData
  })
  const own = useQuery({
    queryKey: ['peaceTreaty', 'own', address, block],
    queryFn: () => getOwnSignature(address!),
    enabled: !!address,
    placeholderData: (previous, query) => (query?.queryKey[2] === address ? previous : undefined)
  })
  // The events are read again only when a total changes, not on every block.
  const signatories = useQuery({
    queryKey: ['peaceTreaty', 'signatories', totals.data?.signatures, totals.data?.proofs],
    queryFn: getSignatories,
    enabled: !!totals.data,
    placeholderData: keepPreviousData
  })
  const shown = signatories.data?.slice(0, visible) ?? []
  const times = useQuery({
    queryKey: ['peaceTreaty', 'times', shown.map((item) => item.block).join()],
    queryFn: () => getBlockTimestamps(shown.map((item) => item.block)),
    enabled: shown.length > 0,
    placeholderData: keepPreviousData
  })

  const number = (value: number): string => new Intl.NumberFormat(i18n.language).format(value)
  const tooLong = new TextEncoder().encode(message.trim()).length > MAX_MESSAGE_LENGTH
  const signed = own.data?.signed
  const blocksLeft = signed && block ? own.data!.nextProofBlock - block : 0

  function send(functionName: string): void {
    tx.run([
      {
        label: '',
        address: peaceTreaty.address,
        abi: peaceTreaty.abi as Abi,
        functionName,
        args: () => [message.trim()]
      }
    ])
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-4">
        <Stat
          label={t('peaceTreaty.signatures')}
          value={totals.data && number(totals.data.signatures)}
        />
        <Stat label={t('peaceTreaty.proofs')} value={totals.data && number(totals.data.proofs)} />
        <Stat
          label={t('peaceTreaty.yourSignature')}
          value={
            !isConnected
              ? t('peaceTreaty.notConnected')
              : own.data && t(signed ? 'peaceTreaty.signed' : 'peaceTreaty.notSigned')
          }
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <Card title={t('peaceTreaty.pledgeTitle')}>
          <blockquote className="my-3 pl-4 border-l-2 border-accent text-gray-200 leading-relaxed">
            {i18n.language === 'pt' ? t('peaceTreaty.pledge') : (totals.data?.pledge ?? '…')}
          </blockquote>
          {i18n.language === 'pt' && totals.data && (
            <details className="mb-3 text-sm text-muted">
              <summary className="hover:cursor-pointer hover:text-white">
                {t('peaceTreaty.original')}
              </summary>
              <p className="mt-2">{totals.data.pledge}</p>
            </details>
          )}
        </Card>

        <Card title={t(signed ? 'peaceTreaty.renewTitle' : 'peaceTreaty.signTitle')}>
          <div className="flex flex-col gap-3 py-3">
            {signed && (
              <p className="flex items-center gap-2 text-sm text-accent font-semibold">
                <MdCheckCircle size={18} className="shrink-0" />
                {t('peaceTreaty.youSigned', { block: number(own.data!.signedAtBlock) })}
              </p>
            )}
            <p className="text-sm text-muted">
              {!signed
                ? t('peaceTreaty.signText')
                : blocksLeft > 0
                  ? t('peaceTreaty.renewLater', {
                      block: number(own.data!.nextProofBlock),
                      count: Math.max(1, Math.round((blocksLeft * SECONDS_PER_BLOCK) / 86_400))
                    })
                  : t('peaceTreaty.renewText')}
            </p>
            {isConnected ? (
              <>
                <textarea
                  className="h-20 p-3 rounded-xl bg-card-2 border border-border text-white text-sm outline-none resize-none placeholder:text-muted focus:border-accent/50"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t('peaceTreaty.message')}
                />
                {tooLong && <p className="text-xs text-red-300">{t('peaceTreaty.tooLong')}</p>}
                <div className="flex gap-3">
                  <button
                    className={`${button} flex-1`}
                    disabled={!own.data || tooLong || blocksLeft > 0}
                    onClick={() => send(signed ? 'proveCommitment' : 'signPeacePledge')}
                  >
                    {t(signed ? 'peaceTreaty.renew' : 'peaceTreaty.sign')}
                  </button>
                  {signed && (
                    <button
                      className="h-11 px-4 rounded-xl border border-border text-sm text-muted hover:text-white hover:cursor-pointer disabled:opacity-40"
                      disabled={tooLong}
                      onClick={() => send('revokePledge')}
                    >
                      {t('peaceTreaty.revoke')}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <button className={button} onClick={() => openWalletChooser()}>
                {t('header.connectWallet')}
              </button>
            )}
          </div>
        </Card>
      </div>

      <Card
        title={t('peaceTreaty.whoSigned')}
        action={signatories.data && number(signatories.data.length)}
      >
        {signatories.isError || totals.isError ? (
          <RpcErrorMessage
            onRetry={() => queryClient.invalidateQueries({ queryKey: ['peaceTreaty'] })}
          />
        ) : !signatories.data ? (
          <Loading rows={3} />
        ) : shown.length === 0 ? (
          <Empty>{t('peaceTreaty.nobody')}</Empty>
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {shown.map((item) => {
              const time = times.data?.get(item.block)
              return (
                <div key={item.address} className="flex flex-col gap-1.5 py-3 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <AddressLink address={item.address} short copy />
                    <span className="flex items-center gap-3 text-xs text-muted">
                      {item.proofs > 0 && t('peaceTreaty.renewals', { count: item.proofs })}
                      {time ? <Age seconds={time} /> : null}
                    </span>
                  </div>
                  {item.message && (
                    <p className="text-gray-200 break-words whitespace-pre-wrap">{item.message}</p>
                  )}
                </div>
              )
            })}
            {signatories.data.length > visible && (
              <button
                className="py-3 text-sm text-accent font-semibold hover:cursor-pointer"
                onClick={() => setVisible(visible + PAGE)}
              >
                {t('peaceTreaty.showMore')}
              </button>
            )}
          </div>
        )}
      </Card>
      <p className="text-xs text-muted max-w-[720px]">{t('peaceTreaty.disclaimer')}</p>
      {tx.loading}
    </section>
  )
}

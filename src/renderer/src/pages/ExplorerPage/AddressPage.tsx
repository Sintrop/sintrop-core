import { JSX, useState } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { getAddress } from 'viem'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { getBalance, getCode, getTransactionCount } from '@renderer/explorer/lib/chain'
import { contractName } from '@renderer/explorer/lib/decode'
import { hexToBigInt } from '@renderer/explorer/lib/format'
import {
  getAddressTransfers,
  getTokenBalance,
  getUserProfile,
  RC_DECIMALS,
  RC_SYMBOL
} from '@renderer/explorer/lib/protocol'
import {
  Card,
  CopyButton,
  DataItem,
  Empty,
  Loading,
  RpcErrorMessage
} from '@renderer/explorer/components/ui'
import { Amount } from '@renderer/explorer/components/links'
import { TransferTable } from '@renderer/explorer/components/tables'

const PAGE = 25

function ProtocolSection({ address }: { address: string }): JSX.Element {
  const { t } = useTranslation()
  const isContract = !!contractName(address)
  const [visible, setVisible] = useState(PAGE)

  const profile = useQuery({
    queryKey: ['explorer', 'profile', address],
    queryFn: () => getUserProfile(address),
    enabled: !isContract
  })
  const token = useQuery({
    queryKey: ['explorer', 'rcBalance', address],
    queryFn: () => getTokenBalance(address)
  })
  const transfers = useQuery({
    queryKey: ['explorer', 'rcTransfers', address],
    queryFn: () => getAddressTransfers(address)
  })

  return (
    <>
      <Card title={t('explorer.regenerationCredit')}>
        {!isContract && (
          <DataItem label={t('explorer.userType')}>
            {profile.isLoading ? (
              '…'
            ) : profile.isError ? (
              '—'
            ) : profile.data?.type === 'undefined' ? (
              <span className="text-muted">{t('explorer.notRegistered')}</span>
            ) : (
              <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-bold text-accent">
                {t(`explorer.roles.${profile.data!.type}`)}
              </span>
            )}
          </DataItem>
        )}
        {!isContract && profile.data?.name && (
          <DataItem label={t('explorer.registeredName')}>{profile.data.name}</DataItem>
        )}
        <DataItem label={t('explorer.rcBalance')}>
          {token.isLoading ? (
            '…'
          ) : token.isError ? (
            '—'
          ) : (
            <Amount value={token.data!.balance} decimals={RC_DECIMALS} symbol={RC_SYMBOL} />
          )}
        </DataItem>
        {token.data && token.data.certified > 0n && (
          <DataItem label={t('explorer.rcCertified')}>
            <Amount value={token.data.certified} decimals={RC_DECIMALS} symbol={RC_SYMBOL} />
          </DataItem>
        )}
      </Card>

      <Card title={t('explorer.rcTransfers')} action={transfers.data?.length}>
        {transfers.isLoading ? (
          <Loading rows={5} />
        ) : transfers.isError ? (
          <RpcErrorMessage onRetry={() => transfers.refetch()} />
        ) : transfers.data!.length === 0 ? (
          <Empty>{t('explorer.noTransfers')}</Empty>
        ) : (
          <>
            <TransferTable transfers={transfers.data!.slice(0, visible)} perspective={address} />
            {transfers.data!.length > visible && (
              <div className="flex justify-center py-4">
                <button
                  onClick={() => setVisible((v) => v + PAGE)}
                  className="px-4 h-9 rounded-xl bg-card-2 border border-border text-white text-sm font-semibold hover:cursor-pointer"
                >
                  {t('explorer.showMore')}
                </button>
              </div>
            )}
          </>
        )}
      </Card>
    </>
  )
}

export function AddressPage(): JSX.Element {
  const { t, i18n } = useTranslation()
  const { address: raw = '' } = useParams()
  let address = raw
  try {
    address = getAddress(raw)
  } catch {
    // shown as typed
  }
  const name = contractName(address)

  const [balance, txCount, code] = useQueries({
    queries: [
      { queryKey: ['explorer', 'balance', address], queryFn: () => getBalance(address) },
      { queryKey: ['explorer', 'txCount', address], queryFn: () => getTransactionCount(address) },
      {
        queryKey: ['explorer', 'code', address],
        queryFn: () => getCode(address),
        staleTime: Infinity
      }
    ]
  })
  const isContract = !!code.data && code.data !== '0x'

  return (
    <ScreenPage pageTitle={name ?? t('explorer.address')} showBack>
      <div className="flex items-center gap-2 font-mono text-sm text-gray-200 break-all">
        {address} <CopyButton value={address} />
      </div>

      <Card title={t('explorer.overview')}>
        {balance.isLoading || txCount.isLoading || code.isLoading ? (
          <Loading rows={3} />
        ) : balance.isError || txCount.isError || code.isError ? (
          <RpcErrorMessage
            onRetry={() => {
              balance.refetch()
              txCount.refetch()
              code.refetch()
            }}
          />
        ) : (
          <>
            <DataItem label={t('explorer.type')}>
              <span className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-card-2 px-2.5 py-0.5 text-xs">
                  {isContract ? t('explorer.contract') : t('explorer.account')}
                </span>
                {isContract && (
                  <Link
                    to={`/contract/${address}`}
                    className="text-sm text-accent font-semibold hover:underline"
                  >
                    {t('explorer.openContract')}
                  </Link>
                )}
              </span>
            </DataItem>
            <DataItem label={t('explorer.sinBalance')}>
              <Amount value={hexToBigInt(balance.data)} maxFractionDigits={18} />
            </DataItem>
            <DataItem label={t('explorer.sentTxs')}>
              {new Intl.NumberFormat(i18n.language).format(hexToBigInt(txCount.data))}
            </DataItem>
          </>
        )}
      </Card>

      <ProtocolSection address={address} />
    </ScreenPage>
  )
}

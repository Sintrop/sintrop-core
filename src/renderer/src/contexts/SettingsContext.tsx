/* eslint-disable react-refresh/only-export-components */
import i18n from '@renderer/i18n'
import { createContext, JSX, ReactNode, useEffect, useState } from 'react'
import { OFFICIAL_RPCS } from '@renderer/services/rpcUrl'

export type UrlType = 'ipfsApi' | 'ipfsGateway' | 'rpc'

interface ChangeOrAddUrlToListProps {
  type: UrlType
  url: string
}

export interface SettingsContextProps {
  ipfsGatewayURL: string
  ipfsApiUrl: string
  ipfsGatewayList: string[]
  ipfsApiList: string[]
  rpcUrl: string
  rpcList: string[]
  addUrlToList: (data: ChangeOrAddUrlToListProps) => void
  changeBaseUrl: (data: ChangeOrAddUrlToListProps) => void
  removeUrl: (data: ChangeOrAddUrlToListProps) => void
  handleChangeLanguage: (lang: string) => void
}

interface SettingsProviderProps {
  children: ReactNode
}
export const SettingsContext = createContext({} as SettingsContextProps)

const DEFAULT_IPFS_API = import.meta.env.VITE_DEFAULT_IPFS_API_URL || 'https://apiipfs.sintrop.com'
const DEFAULT_IPFS_GATEWAY =
  import.meta.env.VITE_DEFAULT_IPFS_GATEWAY_URL || 'https://ipfs.sintrop.com'

/** Servers run by Sintrop: always listed, the first one is the default, and they cannot be removed. */
export const OFFICIAL_URLS: Record<UrlType, string[]> = {
  rpc: OFFICIAL_RPCS,
  ipfsApi: [DEFAULT_IPFS_API],
  ipfsGateway: [DEFAULT_IPFS_GATEWAY]
}

/** Testnet removed from the app: dropped from lists saved by older versions. */
const RETIRED_URLS = ['https://sequoiarpc.sintrop.com']

const LIST_KEYS: Record<UrlType, string> = {
  rpc: 'rpcList',
  ipfsApi: 'ipfsApiList',
  ipfsGateway: 'ipfsGatewayList'
}
const SELECTED_KEYS: Record<UrlType, string> = {
  rpc: 'rpcUrl',
  ipfsApi: 'ipfsApiUrl',
  ipfsGateway: 'ipfsGatewayUrl'
}

export const normalizeUrl = (url: string): string => url.trim().replace(/\/+$/, '')

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // kept for this session only
  }
}

/** Official servers first, then the ones added by the person (saved without the official ones). */
function loadList(type: UrlType): string[] {
  let saved: string[] = []
  try {
    saved = JSON.parse(read(LIST_KEYS[type]) ?? '[]') as string[]
  } catch {
    saved = []
  }
  const custom = saved
    .map(normalizeUrl)
    .filter((url) => url && !RETIRED_URLS.includes(url) && !OFFICIAL_URLS[type].includes(url))
  return [...new Set([...OFFICIAL_URLS[type], ...custom])]
}

function loadSelected(type: UrlType, list: string[]): string {
  const saved = normalizeUrl(read(SELECTED_KEYS[type]) ?? '')
  return list.includes(saved) ? saved : OFFICIAL_URLS[type][0]
}

function saveList(type: UrlType, list: string[]): void {
  write(LIST_KEYS[type], JSON.stringify(list.filter((url) => !OFFICIAL_URLS[type].includes(url))))
}

export function SettingsProvider({ children }: SettingsProviderProps): JSX.Element {
  const { changeLanguage, language } = i18n

  // read synchronously, so the app never starts with the defaults and then switches
  const [lists, setLists] = useState<Record<UrlType, string[]>>(() => ({
    rpc: loadList('rpc'),
    ipfsApi: loadList('ipfsApi'),
    ipfsGateway: loadList('ipfsGateway')
  }))
  const [selected, setSelected] = useState<Record<UrlType, string>>(() => ({
    rpc: loadSelected('rpc', lists.rpc),
    ipfsApi: loadSelected('ipfsApi', lists.ipfsApi),
    ipfsGateway: loadSelected('ipfsGateway', lists.ipfsGateway)
  }))

  // the saved language is applied once, when the app opens
  useEffect(() => {
    const saved = read('language')
    if (saved && language !== saved) changeLanguage(saved)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function changeBaseUrl({ type, url }: ChangeOrAddUrlToListProps): void {
    const value = normalizeUrl(url)
    setSelected((current) => ({ ...current, [type]: value }))
    write(SELECTED_KEYS[type], value)
  }

  function addUrlToList({ type, url }: ChangeOrAddUrlToListProps): void {
    const value = normalizeUrl(url)
    if (!lists[type].includes(value)) {
      const next = [...lists[type], value]
      setLists((current) => ({ ...current, [type]: next }))
      saveList(type, next)
    }
    changeBaseUrl({ type, url: value })
  }

  function removeUrl({ type, url }: ChangeOrAddUrlToListProps): void {
    if (OFFICIAL_URLS[type].includes(url)) return
    const next = lists[type].filter((item) => item !== url)
    setLists((current) => ({ ...current, [type]: next }))
    saveList(type, next)
    if (selected[type] === url) changeBaseUrl({ type, url: OFFICIAL_URLS[type][0] })
  }

  function handleChangeLanguage(lang: string): void {
    changeLanguage(lang)
    write('language', lang)
  }

  return (
    <SettingsContext.Provider
      value={{
        ipfsGatewayURL: selected.ipfsGateway,
        ipfsApiUrl: selected.ipfsApi,
        rpcUrl: selected.rpc,
        ipfsGatewayList: lists.ipfsGateway,
        ipfsApiList: lists.ipfsApi,
        rpcList: lists.rpc,
        addUrlToList,
        changeBaseUrl,
        removeUrl,
        handleChangeLanguage
      }}
    >
      {children}
    </SettingsContext.Provider>
  )
}

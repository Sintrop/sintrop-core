import { useQuery } from '@tanstack/react-query'
import { ReleaseAsset } from '@renderer/utils/goSintrop'

/** Latest go-sintrop release, so the download link follows new versions without an app update. */
export function useLatestRelease(): { tag: string; assets: ReleaseAsset[] } | undefined {
  const { data } = useQuery({
    queryKey: ['goSintropLatestRelease'],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const response = await fetch(
        'https://api.github.com/repos/Sintrop/go-sintrop/releases/latest'
      )
      if (!response.ok) throw new Error(`GitHub ${response.status}`)
      const json = await response.json()
      return { tag: String(json.tag_name), assets: (json.assets ?? []) as ReleaseAsset[] }
    }
  })
  return data
}

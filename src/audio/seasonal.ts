import { seasonalUrls } from '../content/seasonal.ts'

function videoId(link: string): string | null {
  let url: URL
  try { url = new URL(link) } catch { return null }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
  const { hostname, pathname } = url
  let id
  if (hostname === 'youtu.be') id = pathname.slice(1)
  else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(hostname)) {
    id = pathname === '/watch' ? url.searchParams.get('v') : /^\/(?:shorts|embed)\/([^/]+)$/.exec(pathname)?.[1]
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null
}

const key = 'elan.musicSource'

export function seasonalControls(lists: Record<string, string[]>, page?: Window) {
  const videos = new Map<string, string[]>()
  for (const [season, urls] of Object.entries(lists)) {
    const ids = new Set(urls.map(videoId).filter(id => id !== null))
    if (ids.size) videos.set(season, [...ids])
  }
  const valid = (value: string | null) => value && (value === 'auto' || Object.hasOwn(lists, value)) ? value : 'piano'
  let choice = 'piano'
  let store: Storage | undefined
  try {
    store = page?.localStorage
    if (store) choice = valid(store.getItem(key))
  } catch { /* Keep the default if storage is unavailable. */ }

  function update(next: string) {
    if (choice === next) return
    choice = next
    page?.dispatchEvent(new Event('elan:music-source'))
  }
  page?.addEventListener('storage', event => {
    if (event.storageArea && event.storageArea !== store) return
    if (event.key === null || event.key === key) update(valid(event.newValue))
  })

  function chooseMusicSource(value: string): boolean {
    const next = valid(value)
    let saved = false
    try {
      store?.setItem(key, next)
      saved = !!store
    } catch { /* The selection lasts for this page. */ }
    update(next)
    return saved
  }
  // Ownership belongs to the active salon, so check it again after a reset or reload.
  function musicSource(ownsBox: boolean): string {
    // A Music box can remember an empty season until its first playlist arrives.
    return ownsBox || videos.has(choice) ? choice : 'piano'
  }
  function seasonalVideos(ownsBox: boolean, season: string): string[] {
    const source = musicSource(ownsBox)
    return videos.get(source === 'auto' ? season : source)?.slice() ?? []
  }
  return { availableSeasons: [...videos.keys()], musicSource, chooseMusicSource, seasonalVideos }
}

export const { availableSeasons, musicSource, chooseMusicSource, seasonalVideos } =
  seasonalControls(seasonalUrls, globalThis.window)

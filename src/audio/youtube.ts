import { t } from '../i18n/index.ts'
import { enter, next, remember, type Queues } from './playlist.ts'
import { chooseMusicSource } from './seasonal.ts'

interface Video {
  playVideo(): void
  pauseVideo(): void
  getCurrentTime(): number
  getPlayerState(): number
  setVolume(percent: number): void
  loadVideoById(id: string): void
  destroy(): void
}
interface YouTube {
  Player: new (mount: HTMLElement, options: {
    videoId: string
    playerVars: { origin: string; playsinline: 1; start: number }
    events: {
      onReady(): void
      onStateChange(event: { data: number }): void
      onAutoplayBlocked(): void
      onError(): void
    }
  }) => Video
}

// Load the official player only after someone selects a configured list and enables sound.
let pending: Promise<YouTube> | undefined
function api() {
  const page = window as Window & { YT?: YouTube; onYouTubeIframeAPIReady?: () => void }
  if (page.YT?.Player) return Promise.resolve(page.YT)
  return pending ??= new Promise<YouTube>((resolve, reject) => {
    const script = document.createElement('script')
    function fail() {
      clearTimeout(timer)
      script.remove()
      pending = undefined
      reject(new Error('YouTube unavailable'))
    }
    const timer = window.setTimeout(fail, 12000)
    script.onerror = fail
    page.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer)
      if (page.YT?.Player) resolve(page.YT)
      else fail()
    }
    script.src = 'https://www.youtube.com/iframe_api'
    document.head.append(script)
  })
}

const key = 'elan.videoQueues'
function read(): unknown {
  try { return JSON.parse(sessionStorage.getItem(key) ?? 'null') } catch { return null }
}
function write(q: Queues) {
  try { sessionStorage.setItem(key, JSON.stringify(q)) } catch { /* start fresh on the next page */ }
}

/** One visible player. Its video and controls stay together, separate from the game's Web Audio graph. */
export function openVideos(place: string, ids: string[], volume: number, active: () => boolean, unavailable: () => void) {
  const dock = document.createElement('div')
  dock.className = 'seasonal-player'
  const mount = document.createElement('div')
  const prompt = document.createElement('div')
  prompt.hidden = true
  prompt.role = 'status'
  prompt.textContent = t('Press play in YouTube to start.')
  const piano = document.createElement('button')
  piano.type = 'button'
  piano.textContent = t('Back to local music')
  piano.onclick = () => chooseMusicSource('piano')
  dock.append(mount, prompt, piano)
  document.body.append(dock)

  let step = enter(read(), place, ids)
  let video: Video | undefined
  let ready = false, closed = false, resume = true, failures = 0
  let timer = 0
  const visible = () => !closed && active() && !dock.hidden
  function fallback() {
    if (closed || !active()) return
    unavailable()
    const notice = document.createElement('div')
    notice.className = 'seasonal-notice'
    notice.role = 'status'
    notice.textContent = t('YouTube unavailable. Playing local music.')
    document.body.append(notice)
    setTimeout(() => notice.remove(), 4500)
  }
  function sync() {
    if (closed) return
    // A modal can cover the player, and the store or manicure needs the whole play area.
    const covered = !!document.querySelector('dialog[open], iframe.store, #work:not([hidden])')
      || innerWidth < 400 || innerHeight < 400
    if (covered && !dock.hidden && ready && video) {
      resume = video.getPlayerState() !== 2
      video.pauseVideo()
    }
    const wasHidden = dock.hidden
    dock.hidden = covered
    if (!visible()) return
    if (ready && wasHidden && resume) video?.playVideo()
    if (video || loading) return
    loading = true
    api().then(yt => {
      loading = false
      if (!visible()) return
      timer = window.setTimeout(fallback, 15000)
      video = new yt.Player(mount, {
        videoId: step.track!,
        playerVars: { origin: location.origin, playsinline: 1, start: Math.floor(step.offset) },
        events: {
          onReady() {
            clearTimeout(timer)
            if (closed || !video) return
            ready = true
            video.setVolume(Math.round(100 * volume))
            if (visible()) video.playVideo() // Native controls remain available if autoplay is blocked.
          },
          onAutoplayBlocked() { prompt.hidden = false },
          onStateChange({ data }) {
            if (closed || !video) return
            if (data === 1) {
              prompt.hidden = true
              failures = 0
              if (!visible()) video.pauseVideo()
            } else if (data === 0 && visible()) advance()
          },
          onError() {
            if (!visible()) return
            if (++failures >= ids.length) fallback()
            else advance()
          },
        },
      })
    }).catch(fallback)
  }
  function advance() {
    step = next(step.queues, place, ids)
    video?.loadVideoById(step.track!)
  }
  let loading = false
  const observer = new MutationObserver(sync)
  observer.observe(document.body, { childList: true })
  for (const panel of document.querySelectorAll('dialog, #work')) {
    observer.observe(panel, { attributes: true, attributeFilter: ['open', 'hidden'] })
  }
  addEventListener('resize', sync)
  sync()
  return () => {
    closed = true
    clearTimeout(timer)
    observer.disconnect()
    removeEventListener('resize', sync)
    if (ready && video) write(remember(step.queues, place, step.track!, video.getCurrentTime()))
    video?.destroy()
    dock.remove()
  }
}

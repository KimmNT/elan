import { createElement, Volume2 } from 'lucide'
import { effectSrc, placeBed, spotBed, spots, trackSrc, tracks, type Effect, type Place, type Spot } from '../content/sound.ts'
import { t } from '../i18n/index.ts'
import { enter, next, remember, type Queues } from './playlist.ts'
import { soundOptions, type SoundSettings } from './prefs.ts'
import { seasonalVideos } from './seasonal.ts'
import { openVideos } from './youtube.ts'
import './player.css'

/**
 * The page's sound: one player per top-level page that plays the salon (the salon floor or the town), never in the
 * store or wardrobe frames. Three layers on their own volumes: music (piano by default),
 * the place's sound bed, and short effects. Nothing plays until the player taps, clicks or presses a key
 * (the browser's autoplay rule), and nothing plays while the page is hidden or another page holds the salon.
 */
export interface PlayerHooks {
  owns(): boolean // this page still holds the salon (src/ui/elsewhere.ts)
  season(): string
  musicBox(): boolean // read from the current game each time, so a refreshed game is picked up
}
export interface Player {
  setPlace(place: Place): void
  setSpots(levels: Partial<Record<Spot, number>>): void
  effect(name: Effect, gain?: number): void
  refresh(): void // settings, the music box or the claim changed: start or stop to match
  stop(): void // another page took the salon: silence everything for good
}

const queueKey = 'elan.music'
const fade = 0.6 // seconds for a place change

function storage() {
  try { return localStorage } catch { return null }
}
function readQueues(): unknown {
  try { return JSON.parse(storage()?.getItem(queueKey) ?? 'null') } catch { return null }
}
function writeQueues(q: Queues) {
  try { storage()?.setItem(queueKey, JSON.stringify(q)) } catch { /* the place's song restarts next time */ }
}

export function createPlayer(start: Place, hooks: PlayerHooks): Player {
  let place = start
  let settings: SoundSettings = soundOptions.get()
  let ctx: AudioContext | null = null
  let stopped = false
  let buses: Record<'music' | 'places' | 'effects', GainNode> | null = null
  let token = 0 // bumped on every song load: a late load for an older choice pauses itself
  let effectEpoch = 0
  const effects = new Set<AudioBufferSourceNode>()
  let failures = 0
  const ids = tracks.map(x => x.id)
  const song = new Audio()
  song.preload = 'auto'
  let songFade: GainNode | null = null
  let current: string | null = null
  // A place's sound loops its whole decoded file (an <audio loop> leaves a gap at each join of an mp3).
  const beds = new Map<string, { gain: GainNode; source: AudioBufferSourceNode | null; level: number }>()
  const buffers = new Map<string, Promise<AudioBuffer | null>>()
  function decoded(src: string) {
    let buffer = buffers.get(src)
    if (!buffer) {
      const audio = ctx!
      buffer = fetch(src).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
        .then(data => audio.decodeAudioData(data)).catch(() => null) // a missing file stays silent
      buffers.set(src, buffer)
    }
    return buffer
  }
  let spotLevels: Partial<Record<Spot, number>> = {}
  let resume: HTMLButtonElement | null = null

  let gone = false // pagehide ran: nothing starts or writes until the page is shown again
  // Still this page's sound to play and to remember: not stopped, not hidden away, still holding the salon.
  const owner = () => !stopped && !gone && hooks.owns()
  const active = () => owner() && !!ctx && ctx.state === 'running' && !document.hidden
  const musicOn = () => active() && settings.music.on && settings.music.volume > 0
  let videoKey = ''
  let failedList = ''
  let closeVideos: (() => void) | undefined
  function stopVideos() {
    closeVideos?.()
    closeVideos = undefined
    videoKey = ''
  }
  const wantSong = () => musicOn() && !videoKey
  const wantBeds = () => active() && settings.places.on && settings.places.volume > 0

  function volumes() {
    if (!ctx || !buses) return
    const now = ctx.currentTime
    for (const layer of ['music', 'places', 'effects'] as const) {
      const s = settings[layer]
      buses[layer].gain.cancelScheduledValues(now)
      buses[layer].gain.setValueAtTime(s.on ? s.volume : 0, now)
    }
  }

  function unlock() {
    if (stopped) return
    if (!ctx) {
      try { ctx = new AudioContext() } catch { return }
      const master = ctx.destination
      buses = { music: ctx.createGain(), places: ctx.createGain(), effects: ctx.createGain() }
      for (const bus of Object.values(buses)) bus.connect(master)
      songFade = ctx.createGain()
      ctx.createMediaElementSource(song).connect(songFade).connect(buses.music)
      volumes()
    }
    const audio = ctx
    if (audio.state === 'running') refresh()
    // A refused or still-suspended context shows the tap button, place sounds alone included.
    else audio.resume().then(() => { if (audio.state !== 'running') blocked(); refresh() }, blocked)
  }
  // Every key and tap could unlock, but once sound runs (and a wanted song is playing) there is nothing to do: a held
  // walking key would otherwise re-read the settings many times a second.
  const gesture = () => {
    if (ctx?.state === 'running' && !resume && (!wantSong() || !song.paused)) return
    unlock()
  }
  for (const type of ['pointerdown', 'keydown', 'touchend'] as const) addEventListener(type, gesture, { capture: true, passive: true })

  // The song on the element was loaded for this token; anything older (another place, a hidden or stopped page) is not
  // this page's to remember or to advance.
  let loaded = -1
  function savePosition() {
    if (owner() && current && loaded === token && !song.paused) writeQueues(remember(readQueues(), place, current, song.currentTime))
  }
  let ticker = 0
  function unblock() {
    resume?.remove()
    resume = null
  }
  function blocked() {
    if (resume || !owner()) return
    resume = document.createElement('button')
    resume.className = 'sound-resume'
    resume.type = 'button'
    resume.append(createElement(Volume2))
    resume.setAttribute('aria-label', t('Tap for sound'))
    resume.title = t('Tap for sound')
    resume.onclick = () => unlock() // it stays until sound really starts (unblock)
    document.body.append(resume)
  }

  let requested = -1
  function load(track: string | null, offset: number) {
    const mine = ++token
    requested = mine
    current = track
    const src = track ? trackSrc(track) : undefined
    if (!src) { song.pause(); return }
    // Compare whole URLs: the build's paths are relative (./assets/…) while song.src is always absolute.
    const url = new URL(src, document.baseURI).href
    if (song.src !== url) song.src = url
    const begin = () => {
      if (mine !== token) return
      loaded = mine
      // Always seek: a saved position past the end (or a stale one) starts the song from the top.
      song.currentTime = Number.isFinite(song.duration) && offset < song.duration - 1 ? offset : 0
      play()
    }
    if (song.readyState >= 1) begin()
    else song.addEventListener('loadedmetadata', begin, { once: true })
  }
  function play() {
    if (!wantSong()) return
    song.play().then(() => {
      failures = 0
      unblock()
      // Only pause when no song is wanted now: a newer request may be using the element already.
      if (!wantSong()) song.pause()
    }, (error: unknown) => {
      if ((error as { name?: string })?.name === 'NotAllowedError') blocked()
    })
  }
  // Ended or failed: only the song loaded for the current choice moves this place's queue on (not one that ends
  // while a place change fades it out, nor after this page stopped or hid).
  const ours = () => loaded === token && wantSong()
  song.addEventListener('ended', () => {
    if (!ours()) return
    const step = next(readQueues(), place, ids)
    writeQueues(step.queues)
    load(step.track, 0)
  })
  song.addEventListener('error', () => {
    // A missing file fails before its metadata loads, so the request (not the load) must be the current one.
    if (requested !== token || !wantSong()) return
    // A missing or broken file: try the next song once round the list, then stay quiet.
    if (++failures >= ids.length) { song.pause(); return }
    const step = next(readQueues(), place, ids)
    writeQueues(step.queues)
    load(step.track, 0)
  })

  function startSong() {
    if (!wantSong()) {
      savePosition()
      song.pause()
      return
    }
    if (current && !song.paused) return
    if (current && requested === token && loaded !== token) return
    // Same place, same song, paused (hidden tab, settings): carry on from where it stopped.
    if (current && song.src && song.paused && song.readyState >= 1) {
      loaded = token
      play()
      return
    }
    const step = enter(readQueues(), place, ids)
    writeQueues(step.queues)
    load(step.track, step.offset)
  }

  function setBed(key: string, src: string, level: number) {
    if (!ctx || !buses) return
    let b = beds.get(key)
    if (!b) {
      const gain = ctx.createGain()
      gain.gain.value = 0
      gain.connect(buses.places)
      b = { gain, source: null, level: 0 }
      beds.set(key, b)
    }
    const bed = b
    bed.level = level
    const on = wantBeds() && level > 0
    bed.gain.gain.setTargetAtTime(on ? level : 0, ctx.currentTime, fade / 3)
    if (on && !bed.source) {
      const audio = ctx
      decoded(src).then(buffer => {
        // Still wanted once the file arrives, and not started by an earlier call meanwhile.
        if (!buffer || bed.source || !(wantBeds() && bed.level > 0) || audio.state === 'closed') return
        const source = audio.createBufferSource()
        source.buffer = buffer
        source.loop = true
        source.connect(bed.gain)
        source.start()
        bed.source = source
      })
    }
    if (!on && bed.source) setTimeout(() => {
      if (wantBeds() && bed.level > 0) return
      bed.source?.stop()
      bed.source = null
    }, fade * 1000)
  }
  function silenceBeds() {
    for (const b of beds.values()) {
      try { b.source?.stop() } catch { /* already stopped */ }
      b.source = null
    }
  }
  function startBeds() {
    if (!ctx) return
    for (const p of Object.keys(placeBed) as Place[]) if (p === place || beds.has(p)) setBed(p, placeBed[p], p === place ? 1 : 0)
    // The same ambience plays at full level inside the Library and City Hall.
    for (const s of spots) if (s !== place && (place === 'street' || beds.has(s))) setBed(s, spotBed[s], place === 'street' ? spotLevels[s] ?? 0 : 0)
  }

  function refresh() {
    settings = soundOptions.get()
    if (!active() || !settings.effects.on || settings.effects.volume === 0) silenceEffects()
    volumes()
    const videos = musicOn() ? seasonalVideos(hooks.musicBox(), hooks.season()) : []
    // A transient video outage should never overwrite the player's saved music season.
    const list = videos.join(':')
    if (failedList !== list) failedList = ''
    const key = list && failedList !== list ? [place, settings.music.volume, list].join(':') : ''
    if (key !== videoKey) {
      stopVideos()
      videoKey = key
    }
    // With no song wanted, a running context is success (place sounds); a wanted song removes the button once it plays.
    if (active() && !wantSong()) unblock()
    startSong()
    if (key && !closeVideos) closeVideos = openVideos(place, videos, settings.music.volume, musicOn, () => {
      failedList = list
      refresh()
    })
    startBeds()
    clearInterval(ticker)
    // The calendar can change while the owner is in town.
    const season = hooks.season()
    if (musicOn()) ticker = window.setInterval(() => {
      if (!musicOn() || season !== hooks.season()) refresh()
      else if (wantSong()) savePosition()
    }, 3000)
  }

  function silenceEffects() {
    effectEpoch++
    for (const source of effects) { try { source.stop() } catch { /* already stopped */ } }
    effects.clear()
  }

  /** Hidden or leaving: remember the position, then silence everything at once and drop any pending start. */
  function hush() {
    stopVideos()
    savePosition()
    token++
    silenceEffects()
    clearInterval(ticker)
    song.pause()
    silenceBeds()
  }
  addEventListener('visibilitychange', () => {
    if (document.hidden) hush()
    refresh()
  })
  addEventListener('pagehide', () => {
    hush()
    gone = true
  })
  addEventListener('pageshow', e => {
    if (!e.persisted) return
    gone = false
    refresh()
  })
  const unsubscribeSound = soundOptions.subscribe(refresh)
  addEventListener('elan:music-source', refresh)

  return {
    setPlace(to) {
      if (to === place) return
      savePosition()
      const from = place, heard = loaded === token ? current : null
      place = to
      current = null
      token++
      if (closeVideos) return refresh()
      if (ctx && songFade) {
        const now = ctx.currentTime
        songFade.gain.cancelScheduledValues(now)
        songFade.gain.setValueAtTime(songFade.gain.value, now)
        songFade.gain.linearRampToValueAtTime(0, now + fade)
        setTimeout(() => {
          if (place !== to || !ctx || !songFade) return
          // The song kept playing through the fade: remember where it is now, so one song carries on, not 0.6 s back.
          if (owner() && heard && !song.paused) writeQueues(remember(readQueues(), from, heard, song.currentTime))
          const at = ctx.currentTime
          songFade.gain.setValueAtTime(0, at)
          songFade.gain.linearRampToValueAtTime(1, at + fade)
          refresh()
        }, fade * 1000)
        startBeds()
      } else refresh()
    },
    setSpots(levels) {
      spotLevels = { ...spotLevels, ...levels }
      if (place === 'street') for (const s of spots) if ((spotLevels[s] ?? 0) > 0 || beds.has(s)) setBed(s, spotBed[s], spotLevels[s] ?? 0)
    },
    effect(name, gain = 1) {
      if (!active() || !settings.effects.on || settings.effects.volume === 0 || !ctx || !buses) return
      const bus = buses.effects
      const epoch = effectEpoch
      decoded(effectSrc[name]).then(b => {
        if (!b || !ctx || !active() || epoch !== effectEpoch || !settings.effects.on || settings.effects.volume === 0) return
        const source = ctx.createBufferSource()
        const level = ctx.createGain()
        level.gain.value = Math.max(0, Math.min(1, gain))
        source.buffer = b
        source.connect(level).connect(bus)
        effects.add(source)
        source.onended = () => { effects.delete(source); source.disconnect(); level.disconnect() }
        source.start()
      })
    },
    refresh,
    stop() {
      savePosition()
      stopped = true
      token++
      silenceEffects()
      unsubscribeSound()
      removeEventListener('elan:music-source', refresh)
      stopVideos()
      clearInterval(ticker)
      song.pause()
      silenceBeds()
      resume?.remove()
      for (const type of ['pointerdown', 'keydown', 'touchend'] as const) removeEventListener(type, gesture, { capture: true })
      ctx?.close().catch(() => {})
    },
  }
}

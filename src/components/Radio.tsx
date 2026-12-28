import { useCallback, useEffect, useRef, useState } from 'react'
import { personName, txt } from '../data'
import { loadRadio, nowSeconds, slotAt, type RadioTrack, type Slot } from '../data/radio'
import { useLang } from '../i18n'
import { href } from '../router'

/* ---- The bits of the YouTube IFrame API this uses ---- */

interface YTPlayer {
  loadVideoById(args: { videoId: string; startSeconds?: number }): void
  playVideo(): void
  setVolume(volume: number): void
  mute(): void
  unMute(): void
  getCurrentTime(): number
  destroy(): void
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    options: {
      width: string | number
      height: string | number
      playerVars?: Record<string, string | number>
      events?: {
        onReady?: () => void
        onStateChange?: (e: { data: number }) => void
        onError?: (e: { data: number }) => void
      }
    },
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

const YT_ENDED = 0
const YT_PLAYING = 1
const YT_PAUSED = 2

let apiPromise: Promise<YTNamespace> | null = null

function loadYouTubeApi(): Promise<YTNamespace> {
  apiPromise ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT)
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      resolve(window.YT!)
    }
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = () => {
      apiPromise = null
      reject(new Error('YouTube player did not load'))
    }
    document.head.append(script)
  })
  return apiPromise
}

/* ---- The radio ---- */

type Status = 'off' | 'tuning' | 'playing' | 'paused' | 'blocked' | 'empty' | 'error'

const VOLUME_KEY = 'pp-radio-volume'
const DIAL_MARKS = [88, 92, 96, 100, 104, 108]

const clock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** The transistor set on the stall's counter: one station, playing all day and all night */
export function Radio() {
  const { lang, t } = useLang()
  const [status, setStatus] = useState<Status>('off')
  const [big, setBig] = useState(true)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [tracks, setTracks] = useState<RadioTrack[]>([])
  const count = tracks.length
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(() => {
    const saved = Number(localStorage.getItem(VOLUME_KEY))
    return saved > 0 && saved <= 100 ? saved : 80
  })

  const screenRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YTPlayer | null>(null)
  const tracksRef = useRef<RadioTrack[]>([])
  const slotRef = useRef<Slot | null>(null)
  // videos YouTube would not play here (removed, or embedding turned off)
  const brokenRef = useRef(new Set<string>())
  const volumeRef = useRef(volume)

  /**
   * Plays what the station is playing now. `after` is the song that just finished:
   * when its length in radio.json was a little long, the clock can still point at it.
   */
  const tune = useCallback((after?: Slot) => {
    const tracks = tracksRef.current
    const player = playerRef.current
    if (!player || tracks.length === 0) return
    const now = nowSeconds()
    let next = slotAt(tracks, now)
    let live = true
    for (let tries = 0; tries < tracks.length; tries++) {
      const skip = brokenRef.current.has(next.track.yt) || (after && next.track.yt === after.track.yt)
      if (!skip) break
      next = slotAt(tracks, next.endsAt)
      live = false
    }
    if (brokenRef.current.has(next.track.yt)) {
      setStatus('error')
      return
    }
    slotRef.current = next
    setSlot(next)
    setElapsed(live ? now - next.startsAt : 0)
    player.loadVideoById({ videoId: next.track.yt, startSeconds: live ? Math.floor(now - next.startsAt) : 0 })
  }, [])

  const powerOn = useCallback(async () => {
    setStatus('tuning')
    try {
      const [YT, tracks] = await Promise.all([loadYouTubeApi(), loadRadio()])
      tracksRef.current = tracks
      setTracks(tracks)
      if (tracks.length === 0) {
        setStatus('empty')
        return
      }
      const screen = screenRef.current
      if (!screen) return
      // the YouTube API swaps this element for its iframe, so React never owns it
      const host = document.createElement('div')
      screen.replaceChildren(host)
      let started = false
      playerRef.current = new YT.Player(host, {
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3 },
        events: {
          onReady: () => {
            playerRef.current?.setVolume(volumeRef.current)
            tune()
            // a browser that blocks sound until a tap leaves the video waiting
            setTimeout(() => {
              if (!started) setStatus((s) => (s === 'tuning' ? 'blocked' : s))
            }, 4000)
          },
          onStateChange: ({ data }) => {
            if (data === YT_PLAYING) {
              started = true
              setStatus('playing')
            } else if (data === YT_PAUSED) {
              setStatus('paused')
            } else if (data === YT_ENDED) {
              tune(slotRef.current ?? undefined)
            }
          },
          onError: () => {
            const current = slotRef.current
            if (current) brokenRef.current.add(current.track.yt)
            tune()
          },
        },
      })
    } catch {
      setStatus('error')
    }
  }, [tune])

  const powerOff = useCallback(() => {
    playerRef.current?.destroy()
    playerRef.current = null
    screenRef.current?.replaceChildren()
    slotRef.current = null
    setSlot(null)
    setStatus('off')
  }, [])

  // the counter in the window, and catching up when the tab wakes from sleep
  useEffect(() => {
    if (status !== 'playing') return
    const id = setInterval(() => {
      const player = playerRef.current
      if (player) setElapsed(player.getCurrentTime())
    }, 1000)
    return () => clearInterval(id)
  }, [status])

  useEffect(() => {
    volumeRef.current = volume
    localStorage.setItem(VOLUME_KEY, String(volume))
    playerRef.current?.setVolume(volume)
  }, [volume])

  useEffect(() => {
    if (muted) playerRef.current?.mute()
    else playerRef.current?.unMute()
  }, [muted])

  useEffect(() => () => playerRef.current?.destroy(), [])

  /** Back to the live broadcast after a pause, or the first tap on a phone */
  function rejoin() {
    setStatus('tuning')
    tune()
    playerRef.current?.playVideo()
  }

  const on = status !== 'off'

  if (!on) {
    return (
      <button type="button" className="radio-dock" onClick={powerOn}>
        <span className="radio-dock__set" aria-hidden="true">
          <span className="radio-dock__grille" />
          <span className="radio-dock__dial" />
        </span>
        <span className="radio-dock__text">
          <strong>{t('radioName')}</strong>
          <span>{t('radioOn')}</span>
        </span>
      </button>
    )
  }

  const track = slot?.track
  const entry = track?.entry
  const upNext = slot && count > 1 ? slotAt(tracks, slot.endsAt).track.entry : null
  const needle = slot && count > 1 ? slot.position / (count - 1) : 0.5
  const frequency = (88 + needle * 20).toFixed(1)

  return (
    <section className={`radio${big ? '' : ' radio--small'}`} aria-label={t('radioName')}>
      <div className="radio__handle" aria-hidden="true" />
      <div className="radio__top">
        <span className={`radio__lamp${status === 'playing' ? ' radio__lamp--lit' : ''}`} aria-hidden="true" />
        <span className="radio__brand">{t('radioName')}</span>
        <span className="radio__band">FM {frequency}</span>
        <button
          type="button"
          className="radio__knob radio__knob--size"
          onClick={() => setBig((b) => !b)}
          aria-label={big ? t('radioSmaller') : t('radioBigger')}
          title={big ? t('radioSmaller') : t('radioBigger')}
        >
          {big ? '–' : '+'}
        </button>
        <button
          type="button"
          className="radio__knob radio__knob--power"
          onClick={powerOff}
          aria-label={t('radioOff')}
          title={t('radioOff')}
        >
          ⏻
        </button>
      </div>

      <div className="radio__body">
        <div className="radio__screen-wrap">
          {/* the YouTube player has to stay in sight while it plays */}
          <div className="radio__screen" ref={screenRef} />
          {(status === 'blocked' || status === 'paused') && (
            <button type="button" className="radio__tap" onClick={rejoin}>
              {status === 'blocked' ? t('radioTap') : t('radioRejoin')}
            </button>
          )}
          {status === 'tuning' && <p className="radio__static">{t('radioTuning')}</p>}
          {status === 'empty' && <p className="radio__static">{t('radioEmpty')}</p>}
          {status === 'error' && (
            <p className="radio__static">
              {t('radioError')}{' '}
              <button type="button" onClick={() => (playerRef.current ? rejoin() : (powerOff(), powerOn()))}>
                ↻
              </button>
            </p>
          )}
        </div>

        <div className="radio__face">
          <div className="radio__dial" aria-hidden="true">
            <div className="radio__scale">
              {DIAL_MARKS.map((m) => (
                <span key={m}>{m}</span>
              ))}
            </div>
            <span className="radio__needle" style={{ left: `${4 + needle * 92}%` }} />
          </div>

          <div className="radio__now" aria-live="polite">
            {entry ? (
              <>
                <span className="radio__live">{t('radioLive')}</span>
                <a className="radio__song" href={href.song(entry.song.id)}>
                  {txt(entry.song.title, lang)}
                </a>
                <span className="radio__film">
                  <a href={href.film(entry.film.id)}>{txt(entry.film.title, lang)}</a> ({entry.film.year})
                </span>
                <span className="radio__credits">
                  {entry.song.singers.map((id) => personName(id, lang)).join(', ')}
                  {entry.film.music.length > 0 && (
                    <>
                      {' · '}
                      {t('music')}: {entry.film.music.map((id) => personName(id, lang)).join(', ')}
                    </>
                  )}
                </span>
              </>
            ) : (
              <span className="radio__film">
                {count > 0 && (
                  <>
                    {count.toLocaleString('en-IN')} {t('radioSongs')}
                  </>
                )}
              </span>
            )}
          </div>

          {track && (
            <p className="radio__counter">
              <span>{clock(elapsed)}</span> / <span>{clock(track.sec)}</span>
            </p>
          )}

          <div className="radio__controls">
            <button
              type="button"
              className="radio__mute"
              onClick={() => setMuted((m) => !m)}
              aria-pressed={muted}
              aria-label={muted ? t('radioUnmute') : t('radioMute')}
              title={muted ? t('radioUnmute') : t('radioMute')}
            >
              {muted ? '🔇' : '🔊'}
            </button>
            <label className="radio__volume">
              <span className="visually-hidden">{t('radioVolume')}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => {
                  setVolume(Number(e.target.value))
                  setMuted(false)
                }}
              />
            </label>
          </div>

          {upNext && (
            <p className="radio__next">
              {t('radioNext')}: {txt(upNext.song.title, lang)} – {txt(upNext.film.title, lang)}
            </p>
          )}
        </div>
      </div>
      <div className="radio__grille" aria-hidden="true" />
    </section>
  )
}

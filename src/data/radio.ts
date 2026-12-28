import { getSong, type SongEntry } from '.'

/**
 * Paatala Radio: one station that every visitor hears at the same moment.
 *
 * There is no server. The playlist is the songs in public/data/radio.json, shuffled
 * afresh for every round, and the clock says where in that round the station is now.
 * Two visitors with the same radio.json and a correct clock hear the same song at the
 * same second, like tuning in to a real station.
 */

/** public/data/radio.json: song id → YouTube video and its length in seconds */
export type RadioFile = Record<string, { yt: string; sec?: number }>

export interface RadioTrack {
  entry: SongEntry
  yt: string
  sec: number
}

export interface Slot {
  track: RadioTrack
  /** unix seconds the song started and ends on the station */
  startsAt: number
  endsAt: number
  /** where the song sits in this round, 0 … tracks.length - 1 */
  position: number
}

/** The station went on air at midnight UTC, 1 January 2026 */
const ON_AIR = Date.UTC(2026, 0, 1) / 1000
/** For a song whose length nobody has filled in yet */
const DEFAULT_SEC = 300

export async function loadRadio(): Promise<RadioTrack[]> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/radio.json`)
  if (!res.ok) return []
  const file = (await res.json()) as RadioFile
  return Object.keys(file)
    .sort()
    .flatMap((id) => {
      const entry = getSong(id)
      const { yt, sec } = file[id]
      if (!entry || !yt) return []
      return [{ entry, yt, sec: sec && sec > 30 ? sec : DEFAULT_SEC }]
    })
}

/** A small seeded random number generator, so every visitor gets the same shuffle */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle(n: number, round: number) {
  const random = mulberry32(round + 1)
  const order = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

let cached: { tracks: RadioTrack[]; round: number; order: number[] } | null = null

function orderFor(tracks: RadioTrack[], round: number) {
  if (cached?.tracks === tracks && cached.round === round) return cached.order
  const order = shuffle(tracks.length, round)
  // a new round must not open with the song that closed the last one
  if (round > 0 && order.length > 1 && order[0] === shuffle(tracks.length, round - 1).at(-1)) {
    ;[order[0], order[1]] = [order[1], order[0]]
  }
  cached = { tracks, round, order }
  return order
}

/** What the station is playing at unix time `t` (seconds) */
export function slotAt(tracks: RadioTrack[], t: number): Slot {
  const total = tracks.reduce((sum, track) => sum + track.sec, 0)
  const since = Math.max(0, t - ON_AIR)
  const round = Math.floor(since / total)
  const order = orderFor(tracks, round)
  let startsAt = ON_AIR + round * total
  for (let position = 0; position < order.length; position++) {
    const track = tracks[order[position]]
    if (t < startsAt + track.sec) return { track, startsAt, endsAt: startsAt + track.sec, position }
    startsAt += track.sec
  }
  // only reached through rounding at the very end of a round
  return slotAt(tracks, startsAt + 0.001)
}

export const nowSeconds = () => Date.now() / 1000

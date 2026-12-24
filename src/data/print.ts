import { films, type Film, type Text } from './index'

/**
 * How each booklet came off a cheap press: plates a little out of line, paper
 * yellowed with age, a crease here and there, and a small-town publisher.
 * Everything is worked out from the film id, so a booklet looks the same every visit.
 */

/** Process-ink cover colours, the way cheap offset booklets were printed */
const inks = [
  { bg: '#E6007E', fg: '#FFE600' },
  { bg: '#FFE600', fg: '#C4006B' },
  { bg: '#00A859', fg: '#FFF4B0' },
  { bg: '#00A0E3', fg: '#FFE600' },
  { bg: '#F15A24', fg: '#FFFFFF' },
  { bg: '#6A2C91', fg: '#FFE600' },
]

/** Walk the colours in year order, so booklets hanging side by side never match */
export function inkOf(film: Film) {
  const i = films.findIndex((f) => f.id === film.id)
  return inks[(i < 0 ? 0 : i) % inks.length]
}

function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/**
 * Made-up publishers in the style of the old imprints. They are not real
 * businesses, and the back cover says so.
 */
const publishers: { name: Text; town: Text }[] = [
  { name: { te: 'శ్రీ సరస్వతి బుక్ డిపో', en: 'Sri Saraswathi Book Depot' }, town: { te: 'విజయవాడ', en: 'Vijayawada' } },
  { name: { te: 'శ్రీ వెంకటేశ్వర పాటల పుస్తకాలు', en: 'Sri Venkateswara Song Books' }, town: { te: 'తెనాలి', en: 'Tenali' } },
  { name: { te: 'లక్ష్మీ గణపతి పబ్లికేషన్స్', en: 'Lakshmi Ganapathi Publications' }, town: { te: 'ఏలూరు', en: 'Eluru' } },
  { name: { te: 'శ్రీ దుర్గా ప్రింటర్స్', en: 'Sri Durga Printers' }, town: { te: 'రాజమండ్రి', en: 'Rajahmundry' } },
  { name: { te: 'కనకదుర్గ బుక్ స్టాల్', en: 'Kanakadurga Book Stall' }, town: { te: 'గుంటూరు', en: 'Guntur' } },
  { name: { te: 'శ్రీ సాయి పాటల ప్రచురణలు', en: 'Sri Sai Song Publications' }, town: { te: 'కాకినాడ', en: 'Kakinada' } },
  { name: { te: 'రాజేశ్వరి బుక్ డిపో', en: 'Rajeswari Book Depot' }, town: { te: 'ఒంగోలు', en: 'Ongole' } },
  { name: { te: 'బాలాజీ పాటల పుస్తకాలు', en: 'Balaji Song Books' }, town: { te: 'తిరుపతి', en: 'Tirupati' } },
]

export type Print = {
  /** 0 for a booklet printed this year, 1 for one from 1980 */
  age: number
  /** how far the second plate slipped, in px */
  misX: number
  misY: number
  /** a creased corner on about one booklet in three */
  crease: 'left' | 'right' | null
  publisher: (typeof publishers)[number]
}

const THIS_YEAR = new Date().getFullYear()
const cache = new Map<string, Print>()

export function printOf(film: Film): Print {
  let p = cache.get(film.id)
  if (p) return p
  const h = hash(film.id)
  const slip = [-2, -1, 1, 2, 3]
  p = {
    age: Math.min(1, Math.max(0, (THIS_YEAR - film.year) / (THIS_YEAR - 1980))),
    misX: slip[h % slip.length],
    misY: slip[(h >>> 3) % slip.length] / 2,
    crease: h % 3 === 0 ? ((h >>> 5) % 2 ? 'left' : 'right') : null,
    publisher: publishers[(h >>> 7) % publishers.length],
  }
  cache.set(film.id, p)
  return p
}

/** CSS variables for a printed surface (cover or page) */
export function printStyle(film: Film) {
  const p = printOf(film)
  return {
    '--age': p.age.toFixed(2),
    '--mis-x': `${p.misX}px`,
    '--mis-y': `${p.misY}px`,
  } as React.CSSProperties
}

/**
 * Booklets to advertise on the back cover: others by the same composer,
 * nearest in years first, then the busiest booklets from the same year.
 */
export function relatedFilms(film: Film, count = 4): Film[] {
  const picked: Film[] = []
  const take = (list: Film[], n: number) => {
    for (const f of list) {
      if (picked.length >= n) break
      if (f.id !== film.id && !picked.includes(f)) picked.push(f)
    }
  }
  const composer = film.music[0]
  if (composer) {
    take(
      films
        .filter((f) => f.music.includes(composer))
        .sort((a, b) => Math.abs(a.year - film.year) - Math.abs(b.year - film.year)),
      Math.ceil(count / 2),
    )
  }
  take(
    films.filter((f) => f.year === film.year).sort((a, b) => b.songs.length - a.songs.length),
    count,
  )
  // a thin year: fill up with the nearest years
  take(
    [...films].sort((a, b) => Math.abs(a.year - film.year) - Math.abs(b.year - film.year)),
    count,
  )
  return picked
}

export type TapeTrack = { song: Film['songs'][number]; index: number; counter: string }
export type Tape = {
  sideA: TapeTrack[]
  sideB: TapeTrack[]
  side: 'A' | 'B'
  counter: string
  /** 0 at the start of the side, 1 at the end: how much tape has moved to the right reel */
  progress: number
}

/**
 * The film's songs as a cassette: first half on side A, the rest on side B,
 * with the tape counter reading where each song starts.
 */
export function tapeOf(film: Film, current: number): Tape {
  const half = Math.ceil(film.songs.length / 2)
  const side = (from: number, to: number) => {
    let at = 0
    return film.songs.slice(from, to).map((song, i) => {
      const track = { song, index: from + i, counter: String(at).padStart(3, '0') }
      // a song runs about 4 to 5 minutes, which is 60 to 100 turns of a counter
      at += 60 + (hash(song.id) % 40)
      return track
    })
  }
  const sideA = side(0, half)
  const sideB = side(half, film.songs.length)
  const onA = current < half
  const tracks = onA ? sideA : sideB
  const pos = tracks.findIndex((t) => t.index === current)
  return {
    sideA,
    sideB,
    side: onA ? 'A' : 'B',
    counter: tracks[pos]?.counter ?? '000',
    progress: tracks.length ? (pos + 0.5) / tracks.length : 0,
  }
}

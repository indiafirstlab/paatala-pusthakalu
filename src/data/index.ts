export type Lang = 'te' | 'en'
/** English is always there; Telugu only when someone has added it */
export type Text = { en: string; te?: string }

export interface Song {
  id: string
  title: Text
  singers: string[]
  lyricists: string[]
}

export interface Film {
  id: string
  title: Text
  year: number
  music: string[]
  songs: Song[]
  /** English Wikipedia article the credits came from */
  source?: string
}

export interface SongEntry {
  song: Song
  film: Film
  /** position of the song inside its film booklet, from 0 */
  index: number
}

// Filled once by loadData() before the app renders
export let films: Film[] = []
export let people: Record<string, Text> = {}
export let songs: SongEntry[] = []
export let decades: number[] = []
let songById = new Map<string, SongEntry>()
let filmById = new Map<string, Film>()
let searchIndex: string[] = []
type LyricsIndex = { te?: string[]; en?: string[] }
let lyricsTe = new Set<string>()
let lyricsEn = new Set<string>()

export async function loadData() {
  const base = import.meta.env.BASE_URL
  const [f, p, l]: [Film[], Record<string, Text>, LyricsIndex] = await Promise.all([
    fetch(`${base}data/films.json`).then((r) => r.json() as Promise<Film[]>),
    fetch(`${base}data/people.json`).then((r) => r.json() as Promise<Record<string, Text>>),
    // badges only: if this list is missing, the site still works
    fetch(`${base}data/lyrics-index.json`)
      .then((r) => (r.ok ? (r.json() as Promise<LyricsIndex>) : {}))
      .catch((): LyricsIndex => ({})),
  ])
  lyricsTe = new Set(l.te ?? [])
  lyricsEn = new Set(l.en ?? [])
  films = f.sort((a, b) => a.year - b.year || a.title.en.localeCompare(b.title.en))
  people = p
  songs = films.flatMap((film) => film.songs.map((song, index) => ({ song, film, index })))
  songById = new Map(songs.map((e) => [e.song.id, e]))
  filmById = new Map(films.map((film) => [film.id, film]))
  decades = [...new Set(films.map((film) => decadeOf(film.year)))].sort((a, b) => a - b)
  searchIndex = songs.map(({ song, film }) =>
    normalize(
      [
        song.title.en,
        song.title.te,
        film.title.en,
        film.title.te,
        film.year,
        ...[...song.singers, ...song.lyricists, ...film.music].flatMap((id) => [people[id]?.en, people[id]?.te]),
      ].join(' '),
    ),
  )
}

/** The text in the chosen language, or English when Telugu is missing */
export const txt = (t: Text, lang: Lang) => (lang === 'te' && t.te) || t.en

/** Whether a lyrics file exists for the song, in either language */
export const hasLyrics = (songId: string) => lyricsTe.has(songId) || lyricsEn.has(songId)
export const filmHasLyrics = (film: Film) => film.songs.some((s) => hasLyrics(s.id))
export const songsWithLyrics = () => songs.filter((e) => hasLyrics(e.song.id))

export const getFilm = (id: string) => filmById.get(id)
export const getSong = (id: string) => songById.get(id)

export function personName(id: string, lang: Lang): string {
  const p = people[id]
  return p ? txt(p, lang) : id
}

export const decadeOf = (year: number) => Math.floor(year / 10) * 10

export const filmsInDecade = (decade: number) => films.filter((f) => decadeOf(f.year) === decade)

/** What the booklet cost at the bus stand, roughly, in each decade */
export const priceFor = (year: number) =>
  ({ 1970: '0-75', 1980: '1-00', 1990: '2-00', 2000: '5-00', 2010: '10-00', 2020: '20-00' })[decadeOf(year)] ?? '2-00'

/** The first song starts on page 3, after the cover and the contents page */
export const pageOf = (index: number) => index + 3

export function songsByPerson(personId: string) {
  return {
    sang: songs.filter((e) => e.song.singers.includes(personId)),
    wrote: songs.filter((e) => e.song.lyricists.includes(personId)),
    composed: songs.filter((e) => e.film.music.includes(personId)),
  }
}

function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
}

export const SEARCH_LIMIT = 300

export function searchSongs(query: string): { results: SongEntry[]; total: number } {
  const words = normalize(query).split(' ').filter(Boolean)
  if (words.length === 0) return { results: [], total: 0 }
  const results: SongEntry[] = []
  let total = 0
  searchIndex.forEach((hay, i) => {
    if (words.every((w) => hay.includes(w))) {
      total++
      if (results.length < SEARCH_LIMIT) results.push(songs[i])
    }
  })
  return { results, total }
}

/** Links out, so people can hear the song and read its lyrics where they are published */
export function songLinks(song: Song, film: Film) {
  const q = `${song.title.en} ${film.title.en} ${film.year}`
  return {
    youtube: `https://www.youtube.com/results?${new URLSearchParams({ search_query: `${q} song` })}`,
    lyrics: `https://www.google.com/search?${new URLSearchParams({ q: `${q} telugu song lyrics` })}`,
    wikipedia: film.source ? `https://en.wikipedia.org/wiki/${encodeURIComponent(film.source.replace(/ /g, '_'))}` : null,
  }
}

export interface LyricsSection {
  heading?: string
  lines: string[]
}

/**
 * Lyrics files are plain text. A line like [పల్లవి] starts a new section.
 * A line "# source: <url>" says where the text was taken from.
 */
export function parseLyrics(text: string): { sections: LyricsSection[]; source?: string } {
  const sections: LyricsSection[] = []
  let source: string | undefined
  let current: LyricsSection = { lines: [] }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    const meta = line.match(/^#\s*source:\s*(\S+)/i)
    if (meta) {
      source = meta[1]
      continue
    }
    if (line.startsWith('#')) continue
    const heading = line.match(/^\[(.+)\]$/)
    if (heading) {
      if (current.lines.length || current.heading) sections.push(current)
      current = { heading: heading[1], lines: [] }
    } else if (line === '') {
      if (current.lines.length) {
        sections.push(current)
        current = { lines: [] }
      }
    } else {
      current.lines.push(line)
    }
  }
  if (current.lines.length || current.heading) sections.push(current)
  return { sections, source }
}

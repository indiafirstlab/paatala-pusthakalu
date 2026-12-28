#!/usr/bin/env node
/**
 * Puts songs on Paatala Radio (public/data/radio.json): finds each song's video on the
 * official Telugu music labels' YouTube channels, and fills in video lengths.
 *
 *   npm run radio:find                      # match against the labels' channels (all songs)
 *   npm run radio:find -- --refresh         # fetch the channels' upload lists again
 *   npm run radio:find -- --search 90       # then search YouTube for up to 90 songs still missing
 *   npm run radio:find -- --dry-run         # show what would be added, change nothing
 *
 * Needs YOUTUBE_API_KEY, a YouTube Data API v3 key from Google Cloud Console, in the
 * environment or in .env.local. The free quota is 10,000 units a day. Reading a channel
 * costs 1 unit per 50 videos, so all the channels fit in one run. A search costs 100.
 *
 * Matching is by names: a video is taken for a song when its title has both the song's
 * and the film's name in it. Check `git diff` before committing. A wrong video can be fixed
 * by hand: "<song-id>": { "yt": "<video id>", "sec": <length> }. Entries made by hand are kept.
 * Add a wrong match to data/radio-rejected.json so it is never picked again.
 */
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const RADIO = path.join(ROOT, 'public/data/radio.json')
const CACHE = path.join(ROOT, '.radio-cache')

/** Official Telugu music labels, by YouTube handle, best first */
const CHANNELS = [
  'adityamusic',
  'AdityaMusicPlayback',
  'LahariMusicTelugu',
  'TseriesTelugu',
  'SonyMusicSouthOfficial',
  'MangoMusic',
  'SaregamaSouth',
  'MadhuraAudio',
  'volgavideos',
  'TipsTelugu',
  // older films: the companies holding the rights to 80s and 90s Telugu films
  'iDreamIlayarajaMusic',
  'iDreamMusic',
  'VegaMusicOfficial',
  'LahariMusicIndia',
  'iDreamFilmNagar',
  'telugufilmnagar',
  'shalimarcinema',
  'SriBalajiMovies',
]

for (const file of ['.env.local', '.env']) {
  if (existsSync(path.join(ROOT, file))) process.loadEnvFile(path.join(ROOT, file))
}
const KEY = process.env.YOUTUBE_API_KEY
if (!KEY) {
  console.error('Set YOUTUBE_API_KEY in .env.local first (a YouTube Data API v3 key). See .env.example.')
  process.exit(1)
}

const args = process.argv.slice(2)
const flag = (name) => args.includes(name)
const searchAt = args.indexOf('--search')
const searchLimit = searchAt >= 0 ? Number(args[searchAt + 1]) || 90 : 0
const dryRun = flag('--dry-run')

const films = JSON.parse(await readFile(path.join(ROOT, 'public/data/films.json'), 'utf8'))
const radio = existsSync(RADIO) ? JSON.parse(await readFile(RADIO, 'utf8')) : {}
/** Videos checked and found wrong for a song: never matched to it again */
const REJECTED = path.join(ROOT, 'data/radio-rejected.json')
const rejected = existsSync(REJECTED) ? JSON.parse(await readFile(REJECTED, 'utf8')) : {}
const isRejected = (songId, videoId) => rejected[songId]?.yt.includes(videoId) ?? false
const before = Object.keys(radio).length

let units = 0
async function api(endpoint, params, cost = 1) {
  const url = `https://www.googleapis.com/youtube/v3/${endpoint}?${new URLSearchParams({ ...params, key: KEY })}`
  const res = await fetch(url)
  const body = await res.json()
  units += cost
  if (!res.ok) throw new Error(body.error?.message ?? res.statusText)
  return body
}

/* ---- Names, made comparable across spellings: Manasantha / Manasanta, Bheemudo / Bhimudo ---- */

function wordSkeleton(word) {
  return word
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/([bcdgkpst])h/g, '$1')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/(.)\1+/g, '$1')
}

/** Word by word, so "Manam" doesn't match inside "Manamey", padded with spaces for whole-word search */
function skeleton(text) {
  const words = text
    .normalize('NFKD')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
    .map(wordSkeleton)
  return words.length ? ` ${words.join(' ')} ` : ''
}

// Not a song, or not the Telugu version of one
const NOT_A_SONG =
  /jukebox|trailer|teaser|making|promo|\bbgm\b|dialogue|scene|comedy|karaoke|instrumental|cover|reaction|launch|event|#shorts|\bshorts\b|status|full movie|remix|\bdj\b|lo-?fi|slowed|reverb|rap version|preview|trivia|performance|celebration|success meet|veduka|interview|review|public talk|public response|press meet|pre[- ]?release|funny|games|unplugged|shoot live|version[- ]?0?[2-9]|\bhindi\b|\btamil\b|\bkannada\b|\bmalayalam\b/i

/** Better versions score higher: the film's own video, then lyric videos */
function quality(title) {
  const t = title.toLowerCase()
  if (/full video|video song|video -/.test(t)) return 3
  if (/lyric/.test(t)) return 2
  if (/audio|song/.test(t)) return 1
  return 0
}

/** Whether a video title names both the film and the song, as whole words */
function namesBoth(videoKey, filmKey, songKey) {
  if (!filmKey.trim() || !videoKey.includes(filmKey)) return false
  // a title song shares the film's name, so the name has to be there twice
  if (songKey === filmKey) return videoKey.split(filmKey).length > 2
  return videoKey.replace(filmKey, ' ').includes(songKey)
}

/* ---- 1. The labels' upload lists ---- */

async function uploads(handle) {
  const file = path.join(CACHE, `${handle}.json`)
  if (existsSync(file) && !flag('--refresh')) return JSON.parse(await readFile(file, 'utf8'))
  const { items } = await api('channels', { part: 'contentDetails', forHandle: handle })
  const playlist = items?.[0]?.contentDetails.relatedPlaylists.uploads
  if (!playlist) {
    console.warn(`No channel @${handle}, skipping it`)
    return []
  }
  const videos = []
  let pageToken = ''
  do {
    const page = await api('playlistItems', { part: 'snippet', playlistId: playlist, maxResults: '50', pageToken })
    for (const item of page.items) {
      const { title, description, resourceId } = item.snippet
      if (title === 'Private video' || title === 'Deleted video') continue
      videos.push({ id: resourceId.videoId, title, year: description.match(/\b(19[89]\d|20[0-3]\d)\b/g) ?? [] })
    }
    pageToken = page.nextPageToken ?? ''
    process.stdout.write(`\r@${handle}: ${videos.length} videos`)
  } while (pageToken)
  process.stdout.write('\n')
  await mkdir(CACHE, { recursive: true })
  await writeFile(file, JSON.stringify(videos))
  return videos
}

const videos = []
for (const [rank, handle] of CHANNELS.entries()) {
  try {
    for (const v of await uploads(handle)) {
      if (!NOT_A_SONG.test(v.title)) videos.push({ ...v, rank, key: skeleton(v.title) })
    }
  } catch (err) {
    console.error(`@${handle}: ${err.message}`)
    if (/quota/i.test(err.message)) break
  }
}
console.log(`${videos.length} song videos from ${CHANNELS.length} channels`)

/* ---- 2. Match videos to songs ---- */

const filmsBySkeleton = new Map()
for (const film of films) {
  const key = skeleton(film.title.en)
  filmsBySkeleton.set(key, [...(filmsBySkeleton.get(key) ?? []), film])
}

const best = new Map() // song id → { video, score }
let compared = 0
for (const [filmKey, sameName] of filmsBySkeleton) {
  if (filmKey.trim().length < 3) continue
  for (const video of videos) {
    if (!video.key.includes(filmKey)) continue
    // two films of the same name (a remake): the year in the description decides
    const film =
      sameName.length === 1 ? sameName[0] : sameName.find((f) => video.year.includes(String(f.year)) || video.title.includes(String(f.year)))
    if (!film) continue
    // the longest song name that fits, so "Manasa" doesn't take "Manasa O Manasa"'s video
    let song = null
    for (const s of film.songs) {
      const k = skeleton(s.title.en)
      if (s.singers.length === 0) continue // a background-score track, not a song
      if (k.trim().length >= 3 && namesBoth(video.key, filmKey, k))
        if (!song || k.length > skeleton(song.title.en).length) song = s
    }
    compared++
    if (!song || radio[song.id] || isRejected(song.id, video.id)) continue
    // nearer the start of the title is the song's own name, not a mention
    const score = quality(video.title) * 10 - video.rank - video.key.length / 100
    const held = best.get(song.id)
    if (!held || score > held.score) best.set(song.id, { video, score })
  }
}
console.log(`Matched ${best.size} songs (${compared} video and film pairs checked)`)

/* ---- 3. Search for the rest, if asked ---- */

if (searchLimit > 0) {
  const todo = films
    .flatMap((film) => film.songs.map((song) => ({ film, song })))
    .filter(({ song }) => !radio[song.id] && !best.has(song.id) && song.singers.length > 0)
    .sort((a, b) => b.film.year - a.film.year)
    .slice(0, searchLimit)
  for (const { film, song } of todo) {
    try {
      const { items } = await api(
        'search',
        { part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '1', q: `${song.title.en} ${film.title.en} ${film.year} Telugu song` },
        100,
      )
      const hit = items[0]
      // YouTube's top result is often another song from the same film: take it only when it names both
      const title = hit?.snippet.title ?? ''
      if (
        hit &&
        !NOT_A_SONG.test(title) &&
        namesBoth(skeleton(title), skeleton(film.title.en), skeleton(song.title.en)) &&
        !isRejected(song.id, hit.id.videoId)
      ) best.set(song.id, { video: { id: hit.id.videoId, title }, score: 0 })
    } catch (err) {
      console.error(`Search stopped: ${err.message}`)
      break
    }
  }
}

if (dryRun) {
  for (const [id, { video }] of best) console.log(`${id}  →  ${video.title}`)
  console.log(`Dry run: nothing written. API units used: ${units}`)
  process.exit(0)
}

for (const [id, { video }] of best) radio[id] = { yt: video.id }

/* ---- 4. Lengths, and drop what YouTube won't play here ---- */

const unchecked = Object.entries(radio).filter(([, v]) => !v.sec)
for (let i = 0; i < unchecked.length; i += 50) {
  const batch = unchecked.slice(i, i + 50)
  let items
  try {
    ;({ items } = await api('videos', { part: 'contentDetails,status', id: batch.map(([, v]) => v.yt).join(',') }))
  } catch (err) {
    // out of quota: keep what was checked, and leave the rest for the next run
    const left = unchecked.slice(i)
    for (const [id] of left) delete radio[id]
    console.error(`Stopped checking videos (${err.message}). ${left.length} songs wait for the next run.`)
    break
  }
  const found = new Map(items.map((item) => [item.id, item]))
  for (const [id, v] of batch) {
    const item = found.get(v.yt)
    const sec = item ? seconds(item.contentDetails.duration) : 0
    // gone, not embeddable, a short clip, or a whole album
    if (!item || !item.status.embeddable || item.status.privacyStatus !== 'public' || sec < 60 || sec > 15 * 60) delete radio[id]
    else v.sec = sec
  }
}

/** ISO 8601 duration, as YouTube gives it (PT4M49S), to seconds */
function seconds(iso) {
  const [, h = 0, m = 0, s = 0] = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) ?? []
  return Number(h) * 3600 + Number(m) * 60 + Number(s)
}

const sorted = Object.fromEntries(Object.entries(radio).sort(([a], [b]) => a.localeCompare(b)))
await writeFile(RADIO, JSON.stringify(sorted, null, 2) + '\n')
const total = films.reduce((n, f) => n + f.songs.length, 0)
console.log(
  `Paatala Radio: ${Object.keys(sorted).length} of ${total} songs (${Object.keys(sorted).length - before} new). API units used: ${units}`,
)

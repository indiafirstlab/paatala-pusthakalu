#!/usr/bin/env node
/**
 * Adds songs to Paatala Radio (public/data/radio.json) by looking each one up on YouTube,
 * and fills in the length of any video that has none.
 *
 *   YOUTUBE_API_KEY=… npm run radio:find                 # look up 90 songs, songs with lyrics first
 *   YOUTUBE_API_KEY=… npm run radio:find -- --limit 20
 *   YOUTUBE_API_KEY=… npm run radio:find -- --durations  # only fill in missing lengths
 *
 * The key is a YouTube Data API v3 key from Google Cloud Console. Its free quota is
 * 10,000 units a day; a search costs 100, so about 90 songs a day.
 *
 * Search picks the top result, which is not always right: check what it added
 * (git diff) before committing, and prefer the music label's own upload.
 * You can also add a song by hand: "<song-id>": { "yt": "<video id>", "sec": <length> }.
 */
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const RADIO = path.join(ROOT, 'public/data/radio.json')
const KEY = process.env.YOUTUBE_API_KEY
if (!KEY) {
  console.error('Set YOUTUBE_API_KEY first (a YouTube Data API v3 key).')
  process.exit(1)
}

const args = process.argv.slice(2)
const durationsOnly = args.includes('--durations')
const limitAt = args.indexOf('--limit')
const limit = limitAt >= 0 ? Number(args[limitAt + 1]) : 90

const films = JSON.parse(await readFile(path.join(ROOT, 'public/data/films.json'), 'utf8'))
const radio = existsSync(RADIO) ? JSON.parse(await readFile(RADIO, 'utf8')) : {}

async function api(endpoint, params) {
  const url = `https://www.googleapis.com/youtube/v3/${endpoint}?${new URLSearchParams({ ...params, key: KEY })}`
  const res = await fetch(url)
  const body = await res.json()
  if (!res.ok) throw new Error(body.error?.message ?? res.statusText)
  return body
}

/** ISO 8601 duration, as YouTube gives it (PT4M49S), to seconds */
function seconds(iso) {
  const [, h = 0, m = 0, s = 0] = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) ?? []
  return Number(h) * 3600 + Number(m) * 60 + Number(s)
}

const save = () =>
  writeFile(RADIO, JSON.stringify(Object.fromEntries(Object.entries(radio).sort(([a], [b]) => a.localeCompare(b))), null, 2) + '\n')

if (!durationsOnly) {
  const hasLyrics = (id) =>
    existsSync(path.join(ROOT, 'public/lyrics/te', `${id}.txt`)) || existsSync(path.join(ROOT, 'public/lyrics/en', `${id}.txt`))
  // background-score cues ("… BGM", "… theme", "… intro") are not songs for the radio
  const notASong = /\b(bgm|theme|intro|fight|entry|climax|interval)\b/i
  const todo = films
    .flatMap((film) => film.songs.map((song) => ({ film, song })))
    .filter(({ song }) => !radio[song.id] && song.singers.length > 0 && !notASong.test(song.title.en))
    .sort((a, b) => Number(hasLyrics(b.song.id)) - Number(hasLyrics(a.song.id)) || b.film.year - a.film.year)
    .slice(0, limit)

  let added = 0
  for (const { film, song } of todo) {
    try {
      const { items } = await api('search', {
        part: 'snippet',
        type: 'video',
        videoEmbeddable: 'true',
        maxResults: '1',
        q: `${song.title.en} ${film.title.en} ${film.year} Telugu song`,
      })
      const hit = items[0]
      if (!hit) continue
      radio[song.id] = { yt: hit.id.videoId }
      added++
      console.log(`${song.id}  →  ${hit.snippet.channelTitle}: ${hit.snippet.title}`)
    } catch (err) {
      console.error(`Stopped at ${song.id}: ${err.message}`)
      break
    }
  }
  console.log(`Added ${added} songs.`)
}

// lengths, 50 videos a request at 1 unit each
const missing = Object.entries(radio).filter(([, v]) => !v.sec)
for (let i = 0; i < missing.length; i += 50) {
  const batch = missing.slice(i, i + 50)
  const { items } = await api('videos', { part: 'contentDetails', id: batch.map(([, v]) => v.yt).join(',') })
  const length = new Map(items.map((item) => [item.id, seconds(item.contentDetails.duration)]))
  for (const [id, v] of batch) {
    if (length.has(v.yt)) v.sec = length.get(v.yt)
    else {
      console.log(`${id}: video ${v.yt} is gone, taking it off the radio`)
      delete radio[id]
    }
  }
}

await save()
console.log(`Paatala Radio now has ${Object.keys(radio).length} songs.`)

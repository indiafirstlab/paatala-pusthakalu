#!/usr/bin/env node
/**
 * Builds public/data/films.json and public/data/people.json from English Wikipedia:
 * every Telugu film from FIRST_YEAR to LAST_YEAR that has a soundtrack listing,
 * with song titles, singers, lyricists and music directors.
 *
 * Only credits (facts) are imported. Lyrics are never fetched or copied.
 * Hand-made entries in data/curated-*.json are merged in: they add Telugu titles
 * and keep the song ids used by files in public/lyrics/.
 *
 *   node scripts/import-wikipedia.mjs            # uses .wiki-cache/ for pages already fetched
 *   node scripts/import-wikipedia.mjs --refresh  # fetch everything again
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const CACHE = path.join(ROOT, '.wiki-cache')
const OUT = path.join(ROOT, 'public', 'data')
const FIRST_YEAR = 1980
/**
 * Films whose year from the yearly lists is wrong, by article title. A film whose real year
 * is before FIRST_YEAR is left out. "List of Telugu films of 2007" links its Yamagola to the
 * article on NTR's 1977 film; the 2007 film itself is Yamagola Malli Modalayindi.
 */
const YEAR_FIXES = { Yamagola: 1977 }
const LAST_YEAR = new Date().getFullYear()
const API = 'https://en.wikipedia.org/w/api.php'
const UA = 'PaatalaPustakaluImporter/1.0 (song-credits index; respects maxlag)'
const REFRESH = process.argv.includes('--refresh')

// ---------------------------------------------------------------- fetching

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function api(params) {
  const query = new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...params })
  const key = createHash('sha1').update(query.toString()).digest('hex')
  const file = path.join(CACHE, `${key}.json`)
  if (!REFRESH) {
    try {
      return JSON.parse(await readFile(file, 'utf8'))
    } catch {
      /* not cached yet */
    }
  }
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}?${query}`, { headers: { 'User-Agent': UA } })
    const body = res.ok ? await res.json() : null
    if (body && !body.error) {
      await writeFile(file, JSON.stringify(body))
      await sleep(1000) // one request a second keeps us under Wikipedia's limits
      return body
    }
    if (attempt >= 10) throw new Error(`Wikipedia API failed: ${res.status} ${JSON.stringify(body?.error)}`)
    // maxlag or rate limit: wait as long as Wikipedia asks, and longer each time
    const retryAfter = Number(res.headers.get('retry-after')) || 0
    const wait = Math.max(retryAfter * 1000, 5000 * attempt)
    process.stdout.write(`\n  Wikipedia asked us to slow down, waiting ${Math.round(wait / 1000)}s…\n`)
    await sleep(wait)
  }
}

async function wikitext(title) {
  const data = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: title, redirects: '1' })
  return data.query.pages[0]?.revisions?.[0]?.slots.main.content ?? ''
}

async function categoryMembers(category) {
  const titles = []
  let cont = {}
  do {
    const data = await api({ action: 'query', list: 'categorymembers', cmtitle: category, cmlimit: '500', cmnamespace: '0', ...cont })
    titles.push(...(data.query?.categorymembers ?? []).map((m) => m.title))
    cont = data.continue ?? {}
  } while (cont.cmcontinue)
  return titles
}

/** Page text plus Telugu-Wikipedia title, 50 pages per request */
async function fetchPages(titles, withText = true) {
  const pages = new Map()
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50)
    const params = { action: 'query', titles: batch.join('|'), redirects: '1', prop: 'langlinks', lllang: 'te', lllimit: 'max' }
    if (withText) Object.assign(params, { prop: 'revisions|langlinks', rvprop: 'content', rvslots: 'main' })
    const data = await api(params)
    const alias = new Map()
    for (const r of [...(data.query.normalized ?? []), ...(data.query.redirects ?? [])]) alias.set(r.from, r.to)
    const resolve = (t) => {
      let seen = 0
      while (alias.has(t) && seen++ < 5) t = alias.get(t)
      return t
    }
    const byTitle = new Map(data.query.pages.map((p) => [p.title, p]))
    for (const asked of batch) {
      const p = byTitle.get(resolve(asked))
      if (!p || p.missing) continue
      pages.set(asked, {
        title: p.title,
        text: p.revisions?.[0]?.slots.main.content ?? '',
        te: p.langlinks?.[0]?.title ?? null,
      })
    }
    process.stdout.write(`\r  ${Math.min(i + 50, titles.length)} / ${titles.length}`)
  }
  process.stdout.write('\n')
  return pages
}

// ---------------------------------------------------------------- wikitext helpers

/** Remove refs, comments and formatting, turn links into their text */
function clean(s) {
  return s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/\{\{\s*(?:efn|refn|sfn|cn|citation needed|clarify|when|who)[^{}]*\}\}/gi, '')
    .replace(/\{\{\s*(?:nowrap|nobr|small|lang\|[a-z-]+|transl\|[a-z-]+)\|([^{}]*)\}\}/gi, '$1')
    .replace(/\{\{\s*(?:hlist|ubl|unbulleted list|plainlist|flatlist)\s*\|([^{}]*)\}\}/gi, (_, list) => list.split('|').join(', '))
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\S+\s([^\]]*)\]/g, '$1')
    .replace(/<br\s*\/?>/gi, ', ')
    .replace(/<[^>]+>/g, '')
    .replace(/'''?/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Each [[Target|Text]] or plain name in a credit cell, keeping the link target when there is one */
function names(raw) {
  if (!raw) return []
  let s = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/\{\{\s*(?:hlist|ubl|unbulleted list|plainlist|flatlist)\s*\|([^{}]*)\}\}/gi, (_, list) => list.split('|').join(', '))
    .replace(/<br\s*\/?>/gi, ', ')
    .replace(/^\s*\*/gm, ', ')
  const people = []
  // replace links with a placeholder so commas inside link text don't split them
  const links = []
  s = s.replace(/\[\[([^|\]]*)(?:\|([^\]]*))?\]\]/g, (_, target, text) => {
    links.push({ target: target.trim(), text: (text ?? target).trim() })
    return `\u0000${links.length - 1}\u0000`
  })
  for (let part of s.split(/,|;|\s&\s|\s+and\s+|\s\/\s|\n/)) {
    part = part.trim()
    if (!part) continue
    const m = part.match(/\u0000(\d+)\u0000/)
    if (m) {
      const link = links[Number(m[1])]
      const target = link.target.replace(/^:?w:|^en:/i, '')
      if (!target || /^(file|image|category):/i.test(target)) continue
      people.push({ name: stripDisambig(target), shown: clean(link.text), linked: target })
      continue
    }
    const name = tidyName(clean(part))
    if (name && name.length < 50 && !/^[-–—?]+$/.test(name) && !NOT_A_PERSON.test(name))
      people.push({ name, shown: name, linked: null })
  }
  return people
}

const NOT_A_PERSON = /^(.*\bchorus|bgm|various( artists)?|instrumental|traditional|n\/?a|none|unknown|tba|tbd|others?|team|-)$/i

/** "Adi Akkipeddi (rap" -> "Adi Akkipeddi", "Karthik (singer)" -> "Karthik" */
const tidyName = (s) =>
  s
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s*[([].*$/, '')
    .replace(/^[)\]\s:–-]+|[)\]\s:–-]+$/g, '')
    .replace(/^(?:lyrics?|music|singers?|vocals?)\s*(?:by|:)\s*/i, '')
    .trim()

const stripDisambig = (t) => t.replace(/\s*\([^)]*\)\s*$/, '').trim()

export const slug = (s) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Same person spelled differently: "S. P. Balasubrahmanyam", "S.P.Balasubrahmanyam" */
const personKey = (s) => slug(s).replace(/-/g, '')

/** Parameters of a template call, nested templates and links kept intact */
function templateParams(body) {
  const params = {}
  let depth = 0
  let current = ''
  const parts = []
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2)
    if (two === '{{' || two === '[[') {
      depth++
      current += two
      i++
    } else if ((two === '}}' || two === ']]') && depth > 0) {
      depth--
      current += two
      i++
    } else if (body[i] === '|' && depth === 0) {
      parts.push(current)
      current = ''
    } else current += body[i]
  }
  parts.push(current)
  for (const p of parts.slice(1)) {
    const eq = p.indexOf('=')
    if (eq > 0) params[p.slice(0, eq).trim().toLowerCase()] = p.slice(eq + 1).trim()
  }
  return params
}

/** Every {{name ...}} call in the text, with balanced braces */
function findTemplates(text, nameRe) {
  const found = []
  const re = new RegExp(`\\{\\{\\s*(?:${nameRe})\\s*[|}\\n]`, 'gi')
  let m
  while ((m = re.exec(text))) {
    let depth = 0
    let i = m.index
    for (; i < text.length; i++) {
      if (text.startsWith('{{', i)) {
        depth++
        i++
      } else if (text.startsWith('}}', i)) {
        depth--
        i++
        if (depth === 0) break
      }
    }
    found.push({ start: m.index, body: text.slice(m.index + 2, i - 1) })
    re.lastIndex = i
  }
  return found
}

/** The nearest ==Heading== or ;Heading line above a position */
function lastHeading(before) {
  const lines = before.split('\n').filter((l) => /^(=+[^=].*=+\s*$|;\s*\S)/.test(l.trim()))
  return lines.pop() ?? ''
}

const OTHER_LANGUAGE = /tamil|hindi|kannada|malayalam|bengali|marathi|english|odia|oriya|bhojpuri|dubbed/i

// ---------------------------------------------------------------- soundtrack parsing

/** {{Track listing}} blocks. Skips versions in other languages. */
function parseTrackListings(text) {
  const songs = []
  for (const { start, body } of findTemplates(text, 'track ?listing|tracklist')) {
    const p = templateParams(body)
    const heading = lastHeading(text.slice(0, start))
    if (OTHER_LANGUAGE.test(p.headline ?? '') && !/telugu/i.test(p.headline ?? '')) continue
    if (OTHER_LANGUAGE.test(heading) && !/telugu/i.test(heading)) continue
    const extraIsSingers = /sing|vocal|artist|perform/i.test(p.extra_column ?? 'singer')
    const allLyrics = p.all_lyrics ?? p.all_writing
    for (let n = 1; n <= 60; n++) {
      const title = p[`title${n}`]
      if (!title) continue
      songs.push({
        title: cleanTitle(title),
        singers: extraIsSingers ? names(p[`extra${n}`]) : [],
        lyricists: names(p[`lyrics${n}`] ?? p[`writer${n}`] ?? allLyrics),
        music: names(p[`music${n}`] ?? p.all_music),
      })
    }
  }
  return songs.filter((s) => s.title && !/^\d+\.?$/.test(s.title))
}

/** Plain {| wikitable |} soundtracks with Song / Singer / Lyricist headers, rowspans included */
function parseWikitables(text) {
  const songs = []
  const tableRe = /\{\|[\s\S]*?\n\|\}/g
  let m
  while ((m = tableRe.exec(text))) {
    const table = m[0]
    const section = lastHeading(text.slice(0, m.index))
    if (OTHER_LANGUAGE.test(section) && !/telugu/i.test(section)) continue

    const rows = table.split(/\n\|-[^\n]*/).slice(1)
    if (rows.length < 2) continue
    const headerCells = rows[0]
      .split('\n')
      .filter((l) => l.startsWith('!'))
      .flatMap((l) => l.slice(1).split('!!'))
      .map((c) => clean(c.replace(/^[^|[]*\|(?!\|)/, '')).toLowerCase())
    if (headerCells.length === 0) continue
    const col = (re) => headerCells.findIndex((h) => re.test(h))
    const titleCol = headerCells.findIndex((h) => /^(song|songs|title|song title|song name|track)\b/.test(h) && !/\b(no|number|#)\.?$/.test(h))
    const singerCol = col(/sing|vocal|artist/)
    const lyricCol = col(/lyric|writer|written/)
    const musicCol = col(/music|compos/)
    if (titleCol < 0 || singerCol < 0) continue

    const spans = [] // spans[col] = { left, value }
    for (const row of rows.slice(1)) {
      const raw = row
        .split('\n')
        .filter((l) => /^[|!]/.test(l) && !l.startsWith('|}') && !l.startsWith('|+'))
        .flatMap((l) => l.slice(1).split(/\|\||!!/))
      const cells = []
      let r = 0
      for (let c = 0; c < headerCells.length; c++) {
        if (spans[c]?.left > 0) {
          cells.push(spans[c].value)
          spans[c].left--
          continue
        }
        if (r >= raw.length) {
          cells.push('')
          continue
        }
        let cell = raw[r++]
        const attr = cell.match(/^\s*([^|[{]*?)\|(?!\|)([\s\S]*)$/)
        if (attr && /=/.test(attr[1])) {
          const span = attr[1].match(/rowspan\s*=\s*"?(\d+)/i)
          cell = attr[2]
          if (span) spans[c] = { left: Number(span[1]) - 1, value: cell }
        }
        cells.push(cell)
      }
      const title = cleanTitle(cells[titleCol] ?? '')
      if (!title || /^total/i.test(title) || /^\d+\.?$/.test(title)) continue
      songs.push({
        title,
        singers: names(cells[singerCol]),
        lyricists: lyricCol >= 0 ? names(cells[lyricCol]) : [],
        music: musicCol >= 0 ? names(cells[musicCol]) : [],
      })
    }
  }
  return songs
}

function cleanTitle(raw) {
  return clean(raw)
    .replace(/^[|\s]+/, '')
    .replace(/^["“”'‘’]+|["“”'‘’]+$/g, '')
    .replace(/["“”]/g, '')
    .replace(/\s*\((?:\d+:\d+)\)\s*$/, '')
    .trim()
}

/** Section text after the first soundtrack / music heading */
function soundtrackSection(text) {
  const m = text.match(/\n(=={1,2})\s*[^=\n]*(soundtrack|music|songs?)[^=\n]*\1\s*\n/i)
  if (!m) return text
  const rest = text.slice(m.index + m[0].length)
  const end = rest.search(/\n==[^=]/)
  return end >= 0 ? rest.slice(0, end) : rest
}

/** One lyricist named in a sentence such as "All lyrics were written by Sirivennela." */
function lyricistFromProse(section) {
  const m = section.match(/lyrics?\s+(?:for all[^.]*?\s+)?(?:were|was|are|is|have been|had been)?\s*(?:written|penned|composed)\s+(?:entirely\s+)?by\s+([^.;\n]+)/i)
  if (!m) return null
  const found = names(m[1].replace(/\s+(?:while|whereas|with|and the|except)\b.*$/i, ''))
  return found.length === 1 ? found[0] : null
}

function infoboxField(text, field) {
  const box = findTemplates(text, 'infobox film|infobox movie')[0]
  if (!box) return null
  return templateParams(box.body)[field] ?? null
}

// ---------------------------------------------------------------- main

async function main() {
  await mkdir(CACHE, { recursive: true })
  await mkdir(OUT, { recursive: true })

  console.log(`Collecting Telugu films ${FIRST_YEAR}–${LAST_YEAR}…`)
  const filmYear = new Map() // wiki title -> year
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
    const fromList = []
    const list = await wikitext(`List of Telugu films of ${year}`)
    for (const m of list.matchAll(/''\s*\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]\s*''/g)) fromList.push(m[1].trim())
    const fromCategory = await categoryMembers(`Category:${year} Telugu-language films`)
    for (const t of [...fromList, ...fromCategory]) if (!filmYear.has(t)) filmYear.set(t, year)
    process.stdout.write(`\r  ${year}: ${filmYear.size} films so far`)
  }
  process.stdout.write('\n')

  console.log('Reading film pages…')
  const pages = await fetchPages([...filmYear.keys()])

  // Big films keep their songs on a separate soundtrack article
  const soundtrackOf = new Map()
  for (const [asked, page] of pages) {
    if (parseTrackListings(page.text).length || parseWikitables(soundtrackSection(page.text)).length) continue
    const m =
      page.text.match(/\{\{\s*(?:main|main article|further|see also)\s*\|\s*([^|}]*soundtrack[^|}]*)/i) ??
      page.text.match(/\[\[([^\]|]*\(soundtrack\)[^\]|]*)/i)
    if (m) soundtrackOf.set(asked, m[1].trim())
  }
  console.log(`Reading ${soundtrackOf.size} soundtrack articles…`)
  const soundtrackPages = await fetchPages([...new Set(soundtrackOf.values())])
  for (const [asked, st] of soundtrackOf) {
    const sp = soundtrackPages.get(st)
    if (sp) pages.get(asked).soundtrackText = sp.text
  }

  const people = new Map() // key -> { en, te, linked }
  const addPerson = (p) => {
    const key = personKey(p.name)
    if (!key) return null
    const existing = people.get(key)
    if (!existing) people.set(key, { en: p.name, te: null, linked: p.linked })
    else if (!existing.linked && p.linked) existing.linked = p.linked
    return key
  }

  const films = []
  const seenPages = new Set()
  for (const [asked, page] of pages) {
    if (seenPages.has(page.title)) continue
    seenPages.add(page.title)
    const year = YEAR_FIXES[page.title] ?? filmYear.get(asked)
    if (year < FIRST_YEAR) continue
    const section = soundtrackSection(page.text)
    let tracks = parseTrackListings(section)
    if (tracks.length === 0) tracks = parseTrackListings(page.text)
    if (tracks.length === 0) tracks = parseWikitables(section)
    if (tracks.length === 0 && page.soundtrackText) {
      tracks = parseTrackListings(page.soundtrackText)
      if (tracks.length === 0) tracks = parseWikitables(page.soundtrackText)
      const prose = lyricistFromProse(page.soundtrackText)
      if (prose) for (const t of tracks) if (!t.lyricists.length) t.lyricists = [prose]
    }
    if (tracks.length === 0) continue

    const proseLyricist = lyricistFromProse(section)
    if (proseLyricist) for (const t of tracks) if (!t.lyricists.length) t.lyricists = [proseLyricist]
    const infoboxMusic = names(infoboxField(page.text, 'music') ?? '')
    const filmMusic = infoboxMusic.length ? infoboxMusic : tracks.flatMap((t) => t.music)
    const music = [...new Set(filmMusic.map(addPerson).filter(Boolean))]

    const enTitle = stripDisambig(page.title)
    const id = uniqueId(`${slug(enTitle)}-${year}`, films)
    const usedSongIds = new Set()
    const songs = tracks.map((t) => {
      let songId = `${id}--${slug(t.title) || 'song'}`
      for (let n = 2; usedSongIds.has(songId); n++) songId = `${id}--${slug(t.title)}-${n}`
      usedSongIds.add(songId)
      return {
        id: songId,
        title: { en: t.title },
        singers: [...new Set(t.singers.map(addPerson).filter(Boolean))],
        lyricists: [...new Set(t.lyricists.map(addPerson).filter(Boolean))],
      }
    })
    films.push({
      id,
      title: { en: enTitle, ...(page.te ? { te: stripDisambig(page.te) } : {}) },
      year,
      music,
      songs,
      source: page.title,
    })
  }
  console.log(`  ${films.length} films with a song list, ${films.reduce((n, f) => n + f.songs.length, 0)} songs`)

  console.log('Looking up Telugu names for people…')
  const linked = [...new Set([...people.values()].map((p) => p.linked).filter(Boolean))]
  const personPages = await fetchPages(linked, false)
  for (const p of people.values()) {
    const page = p.linked && personPages.get(p.linked)
    if (page?.te) p.te = stripDisambig(page.te)
    // prefer the article name, it is the most common spelling
    if (page) p.en = stripDisambig(page.title)
  }

  // Different spellings linking to the same article are one person
  const canonical = new Map()
  for (const [key, p] of people) {
    const page = p.linked && personPages.get(p.linked)
    if (page) canonical.set(key, personKey(stripDisambig(page.title)))
  }
  for (const [alias, real] of Object.entries(ALIASES)) canonical.set(personKey(alias), personKey(real))
  const remap = (key) => canonical.get(key) ?? key
  for (const [key, p] of [...people]) {
    const to = remap(key)
    if (to === key) continue
    const target = people.get(to)
    if (target) target.te ??= p.te
    else people.set(to, { ...p })
    people.delete(key)
  }
  for (const f of films) {
    f.music = [...new Set(f.music.map(remap))]
    for (const s of f.songs) {
      s.singers = [...new Set(s.singers.map(remap))]
      s.lyricists = [...new Set(s.lyricists.map(remap))]
    }
  }
  for (const real of Object.values(ALIASES)) if (!people.has(personKey(real))) people.set(personKey(real), { en: real, te: null, linked: null })

  mergeCurated(films, people, JSON.parse(await readFile(path.join(ROOT, 'data/curated-films.json'), 'utf8')), JSON.parse(await readFile(path.join(ROOT, 'data/curated-people.json'), 'utf8')))

  // Last tidy-up: wiki markup that slipped into a name, "Karthik (singer), Karthik"
  const dropped = new Set()
  for (const [key, p] of people) {
    let en = tidyName(p.en)
    const parts = en.split(/\s*,\s*/)
    if (parts.length > 1 && parts.every((x) => x === parts[0])) en = parts[0]
    if (!en || /[{}"|=[\]]/.test(en) || NOT_A_PERSON.test(en)) dropped.add(key)
    else p.en = en
  }
  const keep = (ids) => ids.filter((id) => !dropped.has(id))
  for (const f of films) {
    f.music = keep(f.music)
    for (const s of f.songs) {
      s.singers = keep(s.singers)
      s.lyricists = keep(s.lyricists)
    }
  }

  films.sort((a, b) => a.year - b.year || a.title.en.localeCompare(b.title.en))
  const peopleOut = {}
  const used = new Set(films.flatMap((f) => [...f.music, ...f.songs.flatMap((s) => [...s.singers, ...s.lyricists])]))
  for (const [key, p] of [...people].sort()) {
    if (!used.has(key)) continue
    peopleOut[key] = p.te ? { en: p.en, te: p.te } : { en: p.en }
  }

  await writeFile(path.join(OUT, 'films.json'), JSON.stringify(films))
  await writeFile(path.join(OUT, 'people.json'), JSON.stringify(peopleOut))
  const songCount = films.reduce((n, f) => n + f.songs.length, 0)
  console.log(`Wrote ${films.length} films, ${songCount} songs, ${Object.keys(peopleOut).length} people to public/data/`)
}

/** Common unlinked spellings in song tables, and the person they mean */
const ALIASES = {
  Chitra: 'K. S. Chithra',
  'K. S. Chitra': 'K. S. Chithra',
  'K.S. Chitra': 'K. S. Chithra',
  'Chithra': 'K. S. Chithra',
  SPB: 'S. P. Balasubrahmanyam',
  'S. P. Balu': 'S. P. Balasubrahmanyam',
  'S. P. Balasubramanyam': 'S. P. Balasubrahmanyam',
  'S. P. Balasubramaniam': 'S. P. Balasubrahmanyam',
  'S. P. Balasubrahmaniam': 'S. P. Balasubrahmanyam',
  'S. P. Balasubramanium': 'S. P. Balasubrahmanyam',
  'S. P. Balasubramanyan': 'S. P. Balasubrahmanyam',
  Janaki: 'S. Janaki',
  Susheela: 'P. Susheela',
  'P. Suseela': 'P. Susheela',
  Veturi: 'Veturi Sundararama Murthy',
  'Veturi Sundara Rama Murthy': 'Veturi Sundararama Murthy',
  Sirivennela: 'Sirivennela Seetharama Sastry',
  'Sirivennela Sitarama Sastry': 'Sirivennela Seetharama Sastry',
  'Sirivennela Seetarama Sastry': 'Sirivennela Seetharama Sastry',
  'Sirivennela Seetharama Sastri': 'Sirivennela Seetharama Sastry',
  'C. Narayana Reddy': 'C. Narayana Reddy',
  'Dr. C. Narayana Reddy': 'C. Narayana Reddy',
  'Aatreya': 'Acharya Aatreya',
  Athreya: 'Acharya Aatreya',
  'Acharya Atreya': 'Acharya Aatreya',
  Yesudas: 'K. J. Yesudas',
  'K. J. Jesudas': 'K. J. Yesudas',
  Chandrabose: 'Chandrabose',
  'Chandra Bose': 'Chandrabose',
  Keeravani: 'M. M. Keeravani',
  'M. M. Keeravaani': 'M. M. Keeravani',
  'M. M. Kreem': 'M. M. Keeravani',
  DSP: 'Devi Sri Prasad',
  Thaman: 'S. Thaman',
  'Thaman S': 'S. Thaman',
  'S. S. Thaman': 'S. Thaman',
  Ramajogayya: 'Ramajogayya Sastry',
  'Ramajogayya Shastry': 'Ramajogayya Sastry',
  'Ananta Sriram': 'Anantha Sriram',
  'Bhaskarabhatla Ravi Kumar': 'Bhaskarabhatla',
  'Shreya Goshal': 'Shreya Ghoshal',
}

function uniqueId(base, films) {
  let id = base
  for (let n = 2; films.some((f) => f.id === id); n++) id = `${base}-${n}`
  return id
}

/**
 * Hand-made entries: films Wikipedia has no song list for are added as they are.
 * Where Wikipedia has the film, its credits win, and the hand-made Telugu titles
 * and song ids (used by lyrics files) are carried over.
 */
function mergeCurated(films, people, curatedFilms, curatedPeople) {
  const keyOf = (curatedId) => personKey(curatedPeople[curatedId]?.en ?? curatedId)
  for (const name of Object.values(curatedPeople)) {
    const key = personKey(name.en)
    const existing = people.get(key)
    if (existing) existing.te ??= name.te
    else people.set(key, { en: name.en, te: name.te, linked: null })
  }
  const titleKey = (s) => slug(s).replace(/-/g, '').replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u')
  for (const cf of curatedFilms) {
    const match = films.find((f) => f.year === cf.year && titleKey(f.title.en) === titleKey(cf.title.en))
    if (!match) {
      films.push({
        ...cf,
        music: cf.music.map(keyOf),
        songs: cf.songs.map((s) => ({ ...s, singers: s.singers.map(keyOf), lyricists: s.lyricists.map(keyOf) })),
      })
      continue
    }
    match.title.te = cf.title.te
    for (const cs of cf.songs) {
      const k = titleKey(cs.title.en)
      const ws = match.songs.find((s) => {
        const wk = titleKey(s.title.en)
        return wk === k || wk.startsWith(k) || k.startsWith(wk)
      })
      if (ws) {
        ws.id = cs.id
        ws.title.te = cs.title.te
        if (!ws.lyricists.length) ws.lyricists = cs.lyricists.map(keyOf)
        if (!ws.singers.length) ws.singers = cs.singers.map(keyOf)
      } else {
        match.songs.push({ ...cs, singers: cs.singers.map(keyOf), lyricists: cs.lyricists.map(keyOf) })
      }
    }
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})

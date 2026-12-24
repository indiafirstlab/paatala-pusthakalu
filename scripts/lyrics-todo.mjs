#!/usr/bin/env node
/**
 * Writes data/lyrics-todo.csv: every song that has no lyrics file yet,
 * with the file to create for it. Open it in Excel or Google Sheets.
 *
 *   npm run lyrics:todo
 */
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const films = JSON.parse(await readFile(path.join(ROOT, 'public/data/films.json'), 'utf8'))
const people = JSON.parse(await readFile(path.join(ROOT, 'public/data/people.json'), 'utf8'))

const name = (id) => people[id]?.en ?? id
const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`

const rows = [['Year', 'Film', 'Film (Telugu)', 'Song', 'Singers', 'Lyricist', 'Music', 'Telugu lyrics file', 'English lyrics file']]
let done = 0
for (const film of films) {
  for (const song of film.songs) {
    const te = `public/lyrics/te/${song.id}.txt`
    const en = `public/lyrics/en/${song.id}.txt`
    if (existsSync(path.join(ROOT, te)) || existsSync(path.join(ROOT, en))) {
      done++
      continue
    }
    rows.push([
      film.year,
      film.title.en,
      film.title.te ?? '',
      song.title.te ?? song.title.en,
      song.singers.map(name).join(', '),
      song.lyricists.map(name).join(', '),
      film.music.map(name).join(', '),
      te,
      en,
    ])
  }
}

// BOM so Excel opens the Telugu text correctly
await writeFile(path.join(ROOT, 'data/lyrics-todo.csv'), '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\n') + '\n')
console.log(`${rows.length - 1} songs still need lyrics, ${done} have them. Wrote data/lyrics-todo.csv`)

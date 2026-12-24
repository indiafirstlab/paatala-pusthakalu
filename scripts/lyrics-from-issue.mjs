#!/usr/bin/env node
/**
 * Run by .github/workflows/lyrics-submission.yml when a "[Lyrics]" issue is opened.
 * Reads the issue from the event payload (never from the shell), checks it, writes
 * public/lyrics/<lang>/<song-id>.txt and tells the workflow what to commit.
 *
 * Outputs (to $GITHUB_OUTPUT): error, file, branch, commit_message, pr_title, body_file
 *
 * Try it locally:  GITHUB_EVENT_PATH=event.json node scripts/lyrics-from-issue.mjs
 */
import { existsSync } from 'node:fs'
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parseIssueBody, validateSubmission } from './lyrics-submission.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')

async function output(values) {
  const lines = Object.entries(values).map(([k, v]) => {
    const text = String(v)
    return text.includes('\n') ? `${k}<<__END__\n${text}\n__END__` : `${k}=${text}`
  })
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, lines.join('\n') + '\n')
  else console.log(lines.join('\n'))
}

const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'))
const issue = event.issue
const films = JSON.parse(await readFile(path.join(ROOT, 'public/data/films.json'), 'utf8'))

function findSong(songId) {
  for (const film of films) {
    const song = film.songs.find((s) => s.id === songId)
    if (song) return { song, film }
  }
  return null
}

const result = validateSubmission(parseIssueBody(issue.body), findSong)
if (result.error) {
  await output({ error: result.error })
  process.exit(0)
}

const { songId, lang, lyrics, name, source, song, film } = result
const file = `public/lyrics/${lang}/${songId}.txt`
const updating = existsSync(path.join(ROOT, file))
await mkdir(path.dirname(path.join(ROOT, file)), { recursive: true })
await writeFile(path.join(ROOT, file), lyrics)

const songTitle = song.title.te ? `${song.title.en} (${song.title.te})` : song.title.en
const filmTitle = `${film.title.en} (${film.year})`
const langName = lang === 'te' ? 'Telugu' : 'English transliteration'
const verb = updating ? 'Update' : 'Add'

const body = [
  `${verb}s the ${langName} lyrics of **${songTitle}** from *${filmTitle}*.`,
  '',
  `- File: \`${file}\``,
  `- Sent by: ${name || 'someone who did not leave a name'} in #${issue.number}`,
  source ? `- Where the words come from: ${source.replace(/@/g, '@\u200b')}` : '- Where the words come from: not given',
  updating ? '- This replaces the lyrics already on the site.' : null,
  '',
  'Before merging, check that the words are right and that they are in the public domain, written by the sender, or shared with permission.',
  '',
  `Closes #${issue.number}`,
]
  .filter((l) => l !== null)
  .join('\n')

const bodyFile = path.join(process.env.RUNNER_TEMP ?? tmpdir(), `lyrics-pr-${issue.number}.md`)
await writeFile(bodyFile, body)

await output({
  error: '',
  file,
  branch: `lyrics/${songId}`,
  commit_message: `${verb} ${langName} lyrics: ${song.title.en} – ${filmTitle}`,
  pr_title: `${verb} lyrics: ${song.title.en} – ${filmTitle}`,
  body_file: bodyFile,
})

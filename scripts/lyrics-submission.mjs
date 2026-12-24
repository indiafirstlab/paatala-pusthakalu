/**
 * Shared by the GitHub Action and the website's submit function:
 * the issue body format, and the checks a lyrics submission must pass.
 *
 * The issue body is the same one GitHub writes for .github/ISSUE_TEMPLATE/submit-lyrics.yml,
 * so issues from the website and from GitHub are handled the same way.
 *
 * One submission can carry the Telugu lyrics, the English-letters lyrics, or both:
 * they become one pull request.
 */

export const TITLE_PREFIX = '[Lyrics]'
export const LABEL = 'lyrics-submission'
export const MAX_LYRICS = 20000
export const SONG_ID = /^[a-z0-9]+(?:-{1,2}[a-z0-9]+)*$/
export const LANGS = ['te', 'en']

const HEADINGS = {
  songId: 'Song ID',
  lyricsTe: 'Lyrics in Telugu script',
  lyricsEn: 'Lyrics in English letters',
  name: 'Your name (optional)',
  source: 'Where the words come from (optional)',
  confirm: 'Confirmation',
  // older issues: one language picked from a list, one lyrics box
  language: 'Language',
  lyrics: 'Lyrics',
}

const LANG_NAME = { te: 'Telugu', en: 'English letters' }
const CONFIRM_TEXT = 'These lyrics are in the public domain, written by me, or shared with permission.'

/** Write an issue body exactly as GitHub's issue form would */
export function formatIssueBody({ songId, lyrics = {}, name, source }) {
  const value = (v) => (v && String(v).trim()) || '_No response_'
  return [
    `### ${HEADINGS.songId}\n\n${value(songId)}`,
    `### ${HEADINGS.lyricsTe}\n\n${value(lyrics.te)}`,
    `### ${HEADINGS.lyricsEn}\n\n${value(lyrics.en)}`,
    `### ${HEADINGS.name}\n\n${value(name)}`,
    `### ${HEADINGS.source}\n\n${value(source)}`,
    `### ${HEADINGS.confirm}\n\n- [X] ${CONFIRM_TEXT}`,
  ].join('\n\n')
}

/** Read the fields back out of an issue body */
export function parseIssueBody(body) {
  const fields = {}
  const parts = String(body ?? '')
    .replace(/\r\n/g, '\n')
    .split(/^### +(.+?)\s*$/m)
  for (let i = 1; i < parts.length; i += 2) {
    const heading = parts[i].trim().toLowerCase()
    const value = parts[i + 1].trim()
    const key = Object.entries(HEADINGS).find(([, h]) => heading === h.toLowerCase())?.[0]
    if (key) fields[key] = value === '_No response_' ? '' : value
  }
  // an older issue: put its single lyrics box under the language that was picked
  if (fields.lyrics) {
    const lang = String(fields.language ?? '').match(/\((te|en)\)|^(te|en)$/)
    const key = (lang?.[1] ?? lang?.[2]) === 'en' ? 'lyricsEn' : 'lyricsTe'
    fields[key] ||= fields.lyrics
  }
  return fields
}

function cleanLyrics(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/^```[a-z]*\n?|\n?```$/g, '') // someone pasted them in a code block
    .split('\n')
    .filter((line) => !/^\s*#/.test(line)) // source lines are added from the source field only
    .map((line) => line.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Check one language's lyrics; returns an error message or null */
function checkLyrics(lang, lyrics) {
  const box = `The ${LANG_NAME[lang]} lyrics`
  const lines = lyrics.split('\n').filter((l) => l.trim() && !/^\[.*\]$/.test(l.trim()))
  if (lines.length < 2) return `${box} are too short. Send at least two lines.`
  if (lyrics.length > MAX_LYRICS) return `${box} are too long (more than ${MAX_LYRICS} characters).`
  const telugu = /[\u0C00-\u0C7F]/.test(lyrics)
  if (lang === 'te' && !telugu) {
    return 'The Telugu box has no Telugu letters. Put lyrics written in English letters in the English box.'
  }
  if (lang === 'en' && telugu) {
    return 'The English letters box has Telugu letters. Put lyrics in Telugu script in the Telugu box.'
  }
  return null
}

/**
 * Turn raw fields into a clean submission, or explain what is wrong.
 * Returns { songId, lyrics: { te?, en? }, name, source, ...found } or { error }.
 */
export function validateSubmission(fields, findSong) {
  const songId = (fields.songId ?? '').trim().replace(/^.*#\/song\//, '').replace(/[/?#].*$/, '')
  if (!SONG_ID.test(songId) || songId.length > 160) {
    return { error: 'The song id is not valid. Copy it from the end of the song page address, after `#/song/`.' }
  }
  const found = findSong(songId)
  if (!found) return { error: `No song with the id \`${songId}\` is on the site. Check the id on the song page.` }

  if (!/\[x\]/i.test(fields.confirm ?? '')) {
    return { error: 'The confirmation box was not ticked, so the lyrics cannot be accepted.' }
  }

  const given = { te: cleanLyrics(fields.lyricsTe), en: cleanLyrics(fields.lyricsEn) }
  if (!given.te && !given.en) {
    return { error: 'No lyrics were sent. Fill in the Telugu box, the English letters box, or both.' }
  }

  // no @mentions from strangers in pull requests
  const name = String(fields.name ?? '').trim().slice(0, 80).replace(/@/g, '@\u200b')
  const source = String(fields.source ?? '').trim().slice(0, 300)
  const header = /^https?:\/\/\S+$/.test(source) ? `# source: ${source}\n\n` : ''

  const lyrics = {}
  for (const lang of LANGS) {
    if (!given[lang]) continue
    const error = checkLyrics(lang, given[lang])
    if (error) return { error }
    lyrics[lang] = `${header}${given[lang]}\n`
  }

  return { songId, lyrics, name, source, ...found }
}

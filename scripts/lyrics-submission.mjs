/**
 * Shared by the GitHub Action and the website's submit function:
 * the issue body format, and the checks a lyrics submission must pass.
 *
 * The issue body is the same one GitHub writes for .github/ISSUE_TEMPLATE/submit-lyrics.yml,
 * so issues from the website and from GitHub are handled the same way.
 */

export const TITLE_PREFIX = '[Lyrics]'
export const LABEL = 'lyrics-submission'
export const MAX_LYRICS = 20000
export const SONG_ID = /^[a-z0-9]+(?:-{1,2}[a-z0-9]+)*$/

const HEADINGS = {
  songId: 'Song ID',
  language: 'Language',
  lyrics: 'Lyrics',
  name: 'Your name (optional)',
  source: 'Where the words come from (optional)',
  confirm: 'Confirmation',
}

const LANG_LABEL = { te: 'తెలుగు (te)', en: 'English letters (en)' }
const CONFIRM_TEXT = 'These lyrics are in the public domain, written by me, or shared with permission.'

/** Write an issue body exactly as GitHub's issue form would */
export function formatIssueBody({ songId, lang, lyrics, name, source }) {
  const value = (v) => (v && String(v).trim()) || '_No response_'
  return [
    `### ${HEADINGS.songId}\n\n${value(songId)}`,
    `### ${HEADINGS.language}\n\n${LANG_LABEL[lang] ?? value(lang)}`,
    `### ${HEADINGS.lyrics}\n\n${value(lyrics)}`,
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
  return fields
}

/** Turn raw fields into a clean submission, or explain what is wrong */
export function validateSubmission(fields, findSong) {
  const songId = (fields.songId ?? '').trim().replace(/^.*#\/song\//, '').replace(/[/?#].*$/, '')
  if (!SONG_ID.test(songId) || songId.length > 160) {
    return { error: 'The song id is not valid. Copy it from the end of the song page address, after `#/song/`.' }
  }
  const found = findSong(songId)
  if (!found) return { error: `No song with the id \`${songId}\` is on the site. Check the id on the song page.` }

  const langMatch = String(fields.language ?? '').match(/\((te|en)\)|^(te|en)$/)
  const lang = langMatch?.[1] ?? langMatch?.[2]
  if (!lang) return { error: 'Choose the language: Telugu (te) or English letters (en).' }

  if (!/\[x\]/i.test(fields.confirm ?? '')) {
    return { error: 'The confirmation box was not ticked, so the lyrics cannot be accepted.' }
  }

  let lyrics = String(fields.lyrics ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/^```[a-z]*\n?|\n?```$/g, '') // someone pasted them in a code block
    .split('\n')
    .filter((line) => !/^\s*#/.test(line)) // source lines are added from the source field only
    .map((line) => line.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  const lines = lyrics.split('\n').filter((l) => l.trim() && !/^\[.*\]$/.test(l.trim()))
  if (lines.length < 2) return { error: 'The lyrics are too short. Send at least two lines.' }
  if (lyrics.length > MAX_LYRICS) return { error: `The lyrics are too long (more than ${MAX_LYRICS} characters).` }
  if (lang === 'te' && !/[\u0C00-\u0C7F]/.test(lyrics)) {
    return { error: 'Telugu was chosen, but the lyrics have no Telugu letters. Choose English letters (en) instead.' }
  }

  // no @mentions from strangers in pull requests
  const name = String(fields.name ?? '').trim().slice(0, 80).replace(/@/g, '@\u200b')
  const source = String(fields.source ?? '').trim().slice(0, 300)
  if (/^https?:\/\/\S+$/.test(source)) lyrics = `# source: ${source}\n\n${lyrics}`

  return { songId, lang, lyrics: `${lyrics}\n`, name, source, ...found }
}

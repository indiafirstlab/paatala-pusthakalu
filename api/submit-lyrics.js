/**
 * POST /api/submit-lyrics — lets people without a GitHub account send lyrics from the site.
 *
 * It only opens a "[Lyrics]" issue, written exactly like the GitHub issue form would write it.
 * The "Lyrics submission" GitHub Action then checks it, makes the branch and opens the pull request.
 *
 * Runs as a Vercel Function. Environment variables:
 *   GITHUB_TOKEN     fine-grained token for this repository only, permission "Issues: Read and write"
 *   GITHUB_REPO      owner/name, for example ravi/paatala-pusthakalu
 *   ALLOWED_ORIGIN   optional: the site's address, if the site is not served from the same domain
 *   TURNSTILE_SECRET optional: Cloudflare Turnstile secret, to stop spam bots
 */
import { LABEL, TITLE_PREFIX, formatIssueBody, validateSubmission } from '../scripts/lyrics-submission.mjs'

const MAX_BODY = 60_000 // Telugu and English lyrics, up to 20,000 characters each

function json(status, data, origin) {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  if (origin) Object.assign(headers, { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' })
  return new Response(JSON.stringify(data), { status, headers })
}

function allowedOrigin(request) {
  const origin = request.headers.get('origin')
  const allowed = process.env.ALLOWED_ORIGIN
  return allowed && origin === allowed ? origin : null
}

export function OPTIONS(request) {
  const origin = allowedOrigin(request)
  if (!origin) return new Response(null, { status: 204 })
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  })
}

async function passesTurnstile(token, ip) {
  const secret = process.env.TURNSTILE_SECRET
  if (!secret) return true
  if (!token) return false
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token, ...(ip ? { remoteip: ip } : {}) }),
  })
  const data = await res.json().catch(() => ({}))
  return data.success === true
}

export async function POST(request) {
  const origin = allowedOrigin(request)
  const { GITHUB_TOKEN, GITHUB_REPO } = process.env
  if (!GITHUB_TOKEN || !GITHUB_REPO) return json(503, { error: 'not-configured' }, origin)

  const raw = await request.text()
  if (raw.length > MAX_BODY) return json(413, { error: 'too-long' }, origin)
  let input
  try {
    input = JSON.parse(raw)
  } catch {
    return json(400, { error: 'bad-request' }, origin)
  }

  // Bots fill every field; people never see this one
  if (input.website) return json(200, { ok: true }, origin)

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (!(await passesTurnstile(input.turnstileToken, ip))) return json(403, { error: 'captcha' }, origin)

  // { lyricsTe, lyricsEn }; an older page sends { lang, lyrics }
  const lyricsTe = input.lyricsTe ?? (input.lang === 'te' ? input.lyrics : '')
  const lyricsEn = input.lyricsEn ?? (input.lang === 'en' ? input.lyrics : '')
  const fields = {
    songId: input.songId,
    lyricsTe: typeof lyricsTe === 'string' ? lyricsTe : '',
    lyricsEn: typeof lyricsEn === 'string' ? lyricsEn : '',
    name: input.name,
    source: input.source,
    confirm: input.confirm === true ? '- [X]' : '',
  }
  // The song itself is looked up by the GitHub Action; here only the shape is checked
  const checked = validateSubmission(fields, () => ({}))
  if (checked.error) return json(422, { error: 'invalid', message: checked.error }, origin)

  const title = `${TITLE_PREFIX} ${String(input.songTitle ?? checked.songId).replace(/\s+/g, " ").slice(0, 120)}`
  const body = formatIssueBody({
    songId: checked.songId,
    lyrics: {
      te: checked.lyrics.te ? fields.lyricsTe.trim() : '',
      en: checked.lyrics.en ? fields.lyricsEn.trim() : '',
    },
    name: String(input.name ?? '').slice(0, 80),
    source: String(input.source ?? '').slice(0, 300),
  })

  const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'paatala-pustakalu-lyrics-form',
    },
    body: JSON.stringify({ title, body, labels: [LABEL] }),
  })
  if (!res.ok) return json(502, { error: 'github' }, origin)
  const issue = await res.json()
  return json(201, { ok: true, issueUrl: issue.html_url, issueNumber: issue.number }, origin)
}

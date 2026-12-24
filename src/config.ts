/** Set in .env (see .env.example). */

/** owner/name of the GitHub repository; a fork can point the links at its own copy */
export const GITHUB_REPO = (import.meta.env.VITE_GITHUB_REPO as string | undefined)?.trim() || 'indiafirstlab/paatala-pusthakalu'

export const REPO_URL = `https://github.com/${GITHUB_REPO}`

/** A GitHub issue form, with some fields filled in */
export function githubIssueUrl(template: string, fields: Record<string, string> = {}) {
  const params = new URLSearchParams({ template, ...fields })
  return `${REPO_URL}/issues/new?${params}`
}

/** The page the visitor is on, to fill into a report */
export const currentPageUrl = () => location.href

/** Where the website's lyrics form posts to */
export const LYRICS_API = (import.meta.env.VITE_LYRICS_API_URL as string | undefined)?.trim() || '/api/submit-lyrics'

/** GitHub's own lyrics form, with the song already filled in */
export function githubLyricsFormUrl(songId: string, songTitle: string) {
  return githubIssueUrl('submit-lyrics.yml', { title: `[Lyrics] ${songTitle}`, 'song-id': songId })
}

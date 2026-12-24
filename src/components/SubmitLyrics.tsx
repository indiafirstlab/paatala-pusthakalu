import { useId, useState, type FormEvent } from 'react'
import { githubLyricsFormUrl, LYRICS_API } from '../config'
import { hasLyrics, type Film, type Lang, type Song } from '../data'
import { useLang } from '../i18n'

type Status =
  | { state: 'idle' }
  | { state: 'sending' }
  | { state: 'sent'; issueUrl?: string }
  | { state: 'failed'; message: string; offline: boolean }

/**
 * "Send the lyrics" for one song. The site's function opens a GitHub issue,
 * and a GitHub Action turns it into a pull request for the maintainer to review.
 */
export function SubmitLyrics({ song, film }: { song: Song; film: Film }) {
  const { lang, t } = useLang()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<Status>({ state: 'idle' })
  const [form, setForm] = useState({ lang: lang as Lang, lyrics: '', name: '', source: '', confirm: false, website: '' })
  const github = githubLyricsFormUrl(song.id, `${song.title.en} – ${film.title.en} (${film.year})`)
  const correcting = hasLyrics(song.id)

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setStatus({ state: 'sending' })
    try {
      const res = await fetch(LYRICS_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          songId: song.id,
          songTitle: `${song.title.en} – ${film.title.en} (${film.year})`,
          ...form,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { issueUrl?: string; message?: string; error?: string }
      if (res.ok) {
        setStatus({ state: 'sent', issueUrl: data.issueUrl })
        return
      }
      const offline = res.status === 404 || res.status === 503 || res.status === 405
      setStatus({ state: 'failed', offline, message: data.message ?? t(offline ? 'submitOffline' : 'submitFailed') })
    } catch {
      setStatus({ state: 'failed', offline: true, message: t('submitOffline') })
    }
  }

  if (!open) {
    return (
      <div className="submit-lyrics submit-lyrics--closed">
        <button type="button" className="submit-lyrics__open" onClick={() => setOpen(true)}>
          {t(correcting ? 'submitCorrection' : 'submitLyrics')}
        </button>
      </div>
    )
  }

  if (status.state === 'sent') {
    return (
      <div className="submit-lyrics" role="status">
        <h2 className="submit-lyrics__title">{t('submitThanks')}</h2>
        <p>{t('submitReview')}</p>
        {status.issueUrl && (
          <p>
            <a href={status.issueUrl} target="_blank" rel="noreferrer">
              {t('submitTrack')}
            </a>
          </p>
        )}
      </div>
    )
  }

  return (
    <form className="submit-lyrics" onSubmit={onSubmit}>
      <h2 className="submit-lyrics__title">{t(correcting ? 'submitCorrection' : 'submitLyrics')}</h2>
      <p className="submit-lyrics__intro">{t('submitIntro')}</p>

      <fieldset className="submit-lyrics__langs">
        <legend>{t('submitScript')}</legend>
        <label>
          <input type="radio" name={`${id}-lang`} checked={form.lang === 'te'} onChange={() => set('lang', 'te')} />{' '}
          తెలుగు
        </label>
        <label>
          <input type="radio" name={`${id}-lang`} checked={form.lang === 'en'} onChange={() => set('lang', 'en')} />{' '}
          English letters
        </label>
      </fieldset>

      <label className="submit-lyrics__field">
        <span>{t('lyricsLabel')}</span>
        <textarea
          required
          rows={12}
          maxLength={20000}
          value={form.lyrics}
          onChange={(e) => set('lyrics', e.target.value)}
          placeholder={form.lang === 'te' ? '[పల్లవి]\nమొదటి వరుస\nరెండో వరుస\n\n[చరణం 1]\n…' : '[Pallavi]\nfirst line\nsecond line\n\n[Charanam 1]\n…'}
          lang={form.lang}
        />
        <small>{t('lyricsFormatHint')}</small>
      </label>

      <label className="submit-lyrics__field">
        <span>{t('yourName')}</span>
        <input type="text" maxLength={80} value={form.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" />
      </label>

      <label className="submit-lyrics__field">
        <span>{t('wordsFrom')}</span>
        <input type="text" maxLength={300} value={form.source} onChange={(e) => set('source', e.target.value)} />
      </label>

      {/* people never see this; bots that fill it are ignored */}
      <label className="visually-hidden" aria-hidden="true">
        Website
        <input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set('website', e.target.value)} />
      </label>

      <label className="submit-lyrics__confirm">
        <input type="checkbox" required checked={form.confirm} onChange={(e) => set('confirm', e.target.checked)} />
        <span>{t('submitConfirm')}</span>
      </label>

      {status.state === 'failed' && (
        <p className="submit-lyrics__error" role="alert">
          {status.message}
          {status.offline && github && (
            <>
              {' '}
              <a href={github} target="_blank" rel="noreferrer">
                {t('submitOnGithub')}
              </a>
            </>
          )}
        </p>
      )}

      <div className="submit-lyrics__actions">
        <button type="submit" disabled={status.state === 'sending'}>
          {status.state === 'sending' ? t('submitSending') : t('submitSend')}
        </button>
        <button type="button" className="submit-lyrics__cancel" onClick={() => setOpen(false)}>
          {t('submitCancel')}
        </button>
        {github && (
          <a className="submit-lyrics__github" href={github} target="_blank" rel="noreferrer">
            {t('submitOnGithub')}
          </a>
        )}
      </div>
    </form>
  )
}

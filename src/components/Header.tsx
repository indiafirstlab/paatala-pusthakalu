import { useState, type FormEvent } from 'react'
import { films, songs, songsWithLyrics } from '../data'
import { useLang } from '../i18n'
import { href, type Route } from '../router'

const count = (n: number) => n.toLocaleString('en-IN')

/** The stall front: a strip of links, the painted signboard on its ropes, and the counter with the search */
export function Header({ route }: { route: Route }) {
  const { lang, t, toggle } = useLang()
  const [q, setQ] = useState(route.name === 'search' ? route.q : '')

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (q.trim()) location.hash = href.search(q.trim())
  }

  return (
    <header className="masthead">
      <div className="masthead__strip">
        <nav className="masthead__nav" aria-label={t('siteName')}>
          <a href={href.home()} aria-current={route.name === 'home' ? 'page' : undefined}>
            {t('navStall')}
          </a>
          <a href={href.lyrics()} aria-current={route.name === 'lyrics' ? 'page' : undefined}>
            {t('songsWithLyrics')} <span className="masthead__count">{songsWithLyrics().length}</span>
          </a>
        </nav>
        <div className="lang-switch" role="group" aria-label={t('language')}>
          <button type="button" aria-pressed={lang === 'te'} onClick={() => lang !== 'te' && toggle()} lang="te">
            తెలుగు
          </button>
          <button type="button" aria-pressed={lang === 'en'} onClick={() => lang !== 'en' && toggle()} lang="en">
            English
          </button>
        </div>
      </div>

      <div className="masthead__board-wrap">
        <div className="signboard">
          <a href={href.home()} className="signboard__name">
            {t('siteName')}
          </a>
          <p className="signboard__ribbon">{t('tagline')}</p>
          <p className="signboard__badges">
            <span className="signboard__badge signboard__badge--left">
              <strong>{count(films.length)}</strong> {t('booklets')}
            </span>
            <span className="signboard__badge signboard__badge--right">
              <strong>{count(songs.length)}</strong> {t('songsCount')}
            </span>
          </p>
        </div>
      </div>

      <div className="counter">
        <form className="search" role="search" onSubmit={onSubmit}>
          <label htmlFor="search-input" className="counter__label">
            {t('searchLabel')}
          </label>
          <div className="search__slip">
            <input
              id="search-input"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t('searchPlaceholder')}
              autoComplete="off"
            />
            <button type="submit">{t('searchButton')}</button>
          </div>
        </form>
      </div>
    </header>
  )
}

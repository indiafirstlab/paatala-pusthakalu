import { Fragment } from 'react'
import { hasLyrics, personName, pageOf, txt, type SongEntry } from '../data'
import { useLang } from '../i18n'
import { href } from '../router'

/** A comma separated list of people, each a link to their page */
export function Names({ ids }: { ids: string[] }) {
  const { lang } = useLang()
  return (
    <>
      {ids.map((id, i) => (
        <Fragment key={id}>
          {i > 0 && ', '}
          <a className="name-link" href={href.person(id)}>
            {personName(id, lang)}
          </a>
        </Fragment>
      ))}
    </>
  )
}

/** Green when the song's lyrics are on the site, red when they are still to be added */
export function LyricsBadge({ songId, size = 'small' }: { songId: string; size?: 'small' | 'large' }) {
  const { t } = useLang()
  const yes = hasLyrics(songId)
  return (
    <span className={`lyrics-badge lyrics-badge--${yes ? 'yes' : 'no'} lyrics-badge--${size}`}>
      {t(yes ? 'lyricsYes' : 'lyricsNo')}
    </span>
  )
}

/**
 * The contents list, printed the way booklets did it:
 * song title, a dotted leader, then the page number.
 */
export function SongIndex({ entries, showFilm = false }: { entries: SongEntry[]; showFilm?: boolean }) {
  const { lang } = useLang()
  return (
    <ol className="song-index">
      {entries.map(({ song, film, index }) => (
        <li key={song.id}>
          <a href={href.song(song.id)}>
            <span className="song-index__title">
              <span className="song-index__name">
                {txt(song.title, lang)} <LyricsBadge songId={song.id} />
              </span>
              {showFilm && (
                <span className="song-index__film">
                  {txt(film.title, lang)} ({film.year})
                </span>
              )}
            </span>
            <span className="song-index__leader" aria-hidden="true" />
            <span className="song-index__page">{showFilm ? film.year : pageOf(index)}</span>
          </a>
        </li>
      ))}
    </ol>
  )
}

/**
 * A heading set by hand in a letterpress: each word sits a little crooked and takes
 * a little more or less ink. Words, not letters, are moved so Telugu letters stay joined.
 */
export function Press({ children }: { children: string }) {
  const parts = children.split(/(\s+)/)
  return (
    <span className="press">
      {parts.map((part, i) => {
        if (!part.trim()) return part
        let h = i * 7
        for (const ch of part) h = (h * 31 + ch.charCodeAt(0)) % 997
        const style = {
          '--tilt': `${((h % 9) - 4) * 0.22}deg`,
          '--drop': `${((h >> 2) % 5) - 2}px`,
          '--ink': (0.8 + ((h >> 3) % 5) * 0.05).toFixed(2),
        } as React.CSSProperties
        return (
          <span key={i} className="press__word" style={style}>
            {part}
          </span>
        )
      })}
    </span>
  )
}

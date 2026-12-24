import type { ReactNode } from 'react'
import { hasLyrics, txt, type Film, type SongEntry } from '../data'
import { inkOf } from '../data/print'
import { useLang } from '../i18n'
import { href } from '../router'
import { LyricsBadge, Press } from './common'

export type Crumb = { label: string; href?: string }

/** The line printed across the top of a booklet page: where in the stall you are */
export function RunningHead({ trail }: { trail: Crumb[] }) {
  const { t } = useLang()
  const all: Crumb[] = [{ label: t('navStall'), href: href.home() }, ...trail]
  return (
    <nav className="running-head" aria-label={t('youAreHere')}>
      <ol>
        {all.map((c, i) => (
          <li key={i}>
            {c.href && i < all.length - 1 ? (
              <a href={c.href}>{c.label}</a>
            ) : (
              <span aria-current={i === all.length - 1 ? 'page' : undefined}>{c.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}

export type Stamp = { value: string | number; label: string; tone?: 'green' | 'pink' | 'blue' | 'ink' }

/** A title page: a small label tab, the letterpress title, and the counts stamped below */
export function Banner({
  kind,
  title,
  stamps = [],
  children,
}: {
  kind: string
  title: string
  stamps?: Stamp[]
  children?: ReactNode
}) {
  return (
    <header className="banner">
      <p className="banner__kind">{kind}</p>
      <h1 className="banner__title">
        <Press>{title}</Press>
      </h1>
      {stamps.length > 0 && <StampRow stamps={stamps} />}
      {children}
    </header>
  )
}

export function StampRow({ stamps }: { stamps: Stamp[] }) {
  return (
    <ul className="stamps">
      {stamps.map((s, i) => (
        <li key={i} className={`stamp stamp--${s.tone ?? 'ink'}`}>
          <strong>{typeof s.value === 'number' ? s.value.toLocaleString('en-IN') : s.value}</strong> {s.label}
        </li>
      ))}
    </ul>
  )
}

/** Songs gathered under their films: each film a little booklet block with its cover colour on the spine */
export function FilmGroups({ entries, headingLevel = 2 }: { entries: SongEntry[]; headingLevel?: 2 | 3 }) {
  const { lang } = useLang()
  const groups: { film: Film; entries: SongEntry[] }[] = []
  const byFilm = new Map<string, (typeof groups)[number]>()
  for (const e of entries) {
    let g = byFilm.get(e.film.id)
    if (!g) {
      g = { film: e.film, entries: [] }
      byFilm.set(e.film.id, g)
      groups.push(g)
    }
    g.entries.push(e)
  }
  const H = headingLevel === 2 ? 'h2' : 'h3'

  return (
    <div className="film-groups">
      {groups.map(({ film, entries }) => {
        const ink = inkOf(film)
        return (
          <section
            key={film.id}
            className="film-group"
            style={{ '--spine': ink.bg, '--spine-fg': ink.fg } as React.CSSProperties}
          >
            <H className="film-group__head">
              <a href={href.film(film.id)}>{txt(film.title, lang)}</a>
              <span className="film-group__year">{film.year}</span>
            </H>
            <ul className="film-group__songs">
              {entries.map(({ song }) => (
                <li key={song.id} className={hasLyrics(song.id) ? 'has-lyrics' : undefined}>
                  <a href={href.song(song.id)}>{txt(song.title, lang)}</a>
                  <LyricsBadge songId={song.id} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

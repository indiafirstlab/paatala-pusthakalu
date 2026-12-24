import { decades, filmsInDecade, songsWithLyrics, type Film } from '../data'
import { decadeLabel, useLang } from '../i18n'
import { href } from '../router'
import { BookletCover } from './BookletCover'
import { StallFrame } from './Stall'

const PER_YEAR = 2

/**
 * A couple of booklets from every year, hung in year order (1980, 1981, 1982…):
 * the fullest ones of each year, the way a stall shows its best sellers.
 */
function pickByYear(films: Film[]) {
  const byYear = new Map<number, Film[]>()
  for (const f of films) byYear.set(f.year, [...(byYear.get(f.year) ?? []), f])
  return [...byYear.keys()]
    .sort((a, b) => a - b)
    .flatMap((year) =>
      byYear
        .get(year)!
        .sort((a, b) => b.songs.length - a.songs.length || a.title.en.localeCompare(b.title.en))
        .slice(0, PER_YEAR)
        .sort((a, b) => a.title.en.localeCompare(b.title.en)),
    )
}

/** The stall: one string of booklets per decade, held up with clothespins */
export function HomePage() {
  const { lang, t } = useLang()

  return (
    <main className="rack">
      <nav className="decade-jump" aria-label={lang === 'te' ? 'దశకాలు' : 'Decades'}>
        {decades.map((d) => (
          <a key={d} href={href.decade(d)}>
            {decadeLabel(d, lang)}
          </a>
        ))}
        <a href={href.lyrics()} className="decade-jump__lyrics">
          {t('songsWithLyrics')} ({songsWithLyrics().length})
        </a>
      </nav>

      <StallFrame>
        {decades.map((decade) => {
          const all = filmsInDecade(decade)
          const shown = pickByYear(all)
          return (
            <RackRow
              key={decade}
              id={`decade-${decade}`}
              label={`${decadeLabel(decade, lang)} (${all.length} ${t('films')})`}
              films={shown}
              more={all.length > shown.length ? href.decade(decade) : undefined}
            />
          )
        })}
      </StallFrame>
    </main>
  )
}

export function RackRow({ id, label, films, more }: { id: string; label: string; films: Film[]; more?: string }) {
  const { t } = useLang()
  return (
    <section id={id} className="rack__row" aria-labelledby={`h-${id}`}>
      <h2 id={`h-${id}`} className="rack__label">
        {label}
      </h2>
      <ul className="rack__string">
        {films.map((film) => (
          <li key={film.id} className="rack__item">
            <a href={href.film(film.id)} className="rack__link">
              <span className="clothespin" aria-hidden="true" />
              <BookletCover film={film} />
              <span className="visually-hidden">
                {film.year}, {film.songs.length} {t('songsCount')}
              </span>
            </a>
          </li>
        ))}
        {more && (
          <li className="rack__item">
            <a href={more} className="rack__link rack__more">
              <span className="clothespin" aria-hidden="true" />
              <span className="rack__more-card">{t('moreBooklets')}</span>
            </a>
          </li>
        )}
      </ul>
    </section>
  )
}

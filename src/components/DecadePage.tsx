import { filmsInDecade, songsWithLyrics, decadeOf } from '../data'
import { decadeLabel, useLang } from '../i18n'
import { RackRow } from './HomePage'
import { NotFound } from './NotFound'
import { Banner, RunningHead } from './PageParts'
import { StallFrame } from './Stall'

/** Every booklet of a decade, one string per year */
export function DecadePage({ decade }: { decade: number }) {
  const { lang, t } = useLang()
  const all = filmsInDecade(decade)
  if (all.length === 0) return <NotFound />
  const years = [...new Set(all.map((f) => f.year))].sort((a, b) => a - b)
  const songCount = all.reduce((n, f) => n + f.songs.length, 0)
  const withLyrics = songsWithLyrics().filter((e) => decadeOf(e.film.year) === decade).length

  return (
    <main className="rack">
      <div className="rack__head">
        <RunningHead trail={[{ label: decadeLabel(decade, lang) }]} />
        <Banner
          kind={t('decade')}
          title={decadeLabel(decade, lang)}
          stamps={[
            { value: all.length, label: t('films'), tone: 'pink' },
            { value: songCount, label: t('songsCount'), tone: 'blue' },
            ...(withLyrics ? [{ value: withLyrics, label: t('withLyrics'), tone: 'green' as const }] : []),
          ]}
        >
          <nav className="year-tabs" aria-label={t('jumpToYear')}>
            {years.map((y) => (
              <a
                key={y}
                href={`#year-${y}`}
                onClick={(e) => {
                  e.preventDefault()
                  document.getElementById(`year-${y}`)?.scrollIntoView({ block: 'start' })
                }}
              >
                {y}
              </a>
            ))}
          </nav>
        </Banner>
      </div>
      <StallFrame>
        {years.map((y) => {
          const films = all.filter((f) => f.year === y)
          return <RackRow key={y} id={`year-${y}`} label={`${y} (${films.length} ${t('films')})`} films={films} />
        })}
      </StallFrame>
    </main>
  )
}

import { people, SEARCH_LIMIT, searchSongs, songsByPerson, songsWithLyrics, txt, type SongEntry } from '../data'
import { useLang } from '../i18n'
import { Banner, FilmGroups, RunningHead, StampRow, type Stamp } from './PageParts'
import { Press } from './common'
import { NotFound } from './NotFound'

const filmCount = (entries: SongEntry[]) => new Set(entries.map((e) => e.film.id)).size

export function SearchPage({ q }: { q: string }) {
  const { t } = useLang()
  const { results, total } = searchSongs(q)

  return (
    <main className="spread-wrap">
      <RunningHead trail={[{ label: `${t('resultsFor')}: ${q}` }]} />
      <Banner
        kind={t('resultsFor')}
        title={`“${q}”`}
        stamps={
          total
            ? [
                { value: total, label: t('songsCount'), tone: 'pink' },
                { value: filmCount(results), label: t('films'), tone: 'blue' },
              ]
            : []
        }
      >
        {total > SEARCH_LIMIT && (
          <p className="banner__note">
            {t('showingFirst')} {SEARCH_LIMIT}. {t('narrowSearch')}
          </p>
        )}
      </Banner>
      {results.length ? (
        <FilmGroups entries={results} />
      ) : (
        <div className="empty-slip">
          <p>{t('noResults')}</p>
        </div>
      )}
    </main>
  )
}

export function PersonPage({ id }: { id: string }) {
  const { lang, t } = useLang()
  if (!people[id]) return <NotFound />
  const name = txt(people[id], lang)
  const { sang, wrote, composed } = songsByPerson(id)
  const groups = [
    { key: 'composed', label: t('composed'), role: t('music'), entries: composed, tone: 'pink' as const },
    { key: 'sang', label: t('sang'), role: t('singers'), entries: sang, tone: 'blue' as const },
    { key: 'wrote', label: t('wrote'), role: t('lyricist'), entries: wrote, tone: 'green' as const },
  ]
    .filter((g) => g.entries.length > 0)
    // the work they are best known for comes first
    .sort((a, b) => b.entries.length - a.entries.length)

  const all = [...composed, ...sang, ...wrote]
  const years = all.map((e) => e.film.year)
  const from = Math.min(...years)
  const to = Math.max(...years)

  return (
    <main className="spread-wrap">
      <RunningHead trail={[{ label: name }]} />
      <header className="artist-card">
        <div className="artist-card__portrait" aria-hidden="true">
          <span>{[...name][0]}</span>
        </div>
        <div className="artist-card__body">
          <p className="banner__kind">{t('artist')}</p>
          <h1 className="artist-card__name">
            <Press>{name}</Press>
          </h1>
          <p className="artist-card__years">
            {from === to ? from : `${from} – ${to}`} &nbsp;|&nbsp; {filmCount(all)} {t('films')}
          </p>
          <ul className="artist-card__roles">
            {groups.map((g) => (
              <li key={g.key}>
                <button
                  type="button"
                  className={`stamp stamp--${g.tone}`}
                  onClick={() => document.getElementById(`role-${g.key}`)?.scrollIntoView({ block: 'start' })}
                >
                  <strong>{g.entries.length.toLocaleString('en-IN')}</strong> {g.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </header>

      {groups.map((g) => (
        <section key={g.key} id={`role-${g.key}`} className="role-section">
          <h2 className="section-tab">
            {g.label} <span>({g.entries.length.toLocaleString('en-IN')})</span>
          </h2>
          <FilmGroups entries={g.entries} headingLevel={3} />
        </section>
      ))}
    </main>
  )
}

/** Every song whose lyrics are on the site */
export function LyricsListPage() {
  const { t } = useLang()
  const entries = songsWithLyrics()
  const stamps: Stamp[] = [
    { value: entries.length, label: t('songsCount'), tone: 'green' },
    { value: filmCount(entries), label: t('films'), tone: 'blue' },
  ]
  return (
    <main className="spread-wrap">
      <RunningHead trail={[{ label: t('songsWithLyrics') }]} />
      <Banner kind={t('collection')} title={t('songsWithLyrics')}>
        <StampRow stamps={stamps} />
        <p className="banner__note">{t('lyricsListNote')}</p>
      </Banner>
      <FilmGroups entries={entries} />
    </main>
  )
}

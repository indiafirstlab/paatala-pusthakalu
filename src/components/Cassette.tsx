import { personName, txt, type Film } from '../data'
import { inkOf, tapeOf, type TapeTrack } from '../data/print'
import { useLang } from '../i18n'
import { href } from '../router'

/** The cassette at the top of a song page: which side, how far the tape has run */
export function Cassette({ film, index }: { film: Film; index: number }) {
  const { lang, t } = useLang()
  const ink = inkOf(film)
  const tape = tapeOf(film, index)
  // tape winds from the left reel to the right one as the side plays
  const left = 1 - tape.progress
  const right = tape.progress

  return (
    <div
      className="cassette"
      style={
        {
          '--tape-bg': ink.bg,
          '--tape-fg': ink.fg,
          '--wind-left': left.toFixed(2),
          '--wind-right': right.toFixed(2),
        } as React.CSSProperties
      }
    >
      {[1, 2, 3, 4].map((n) => (
        <span key={n} className={`cassette__screw cassette__screw--${n}`} aria-hidden="true" />
      ))}
      <div className="cassette__label">
        <div className="cassette__stripe">
          <span className="cassette__side" aria-label={`${t('side')} ${tape.side}`}>
            {tape.side}
          </span>
          <span className="cassette__film">{txt(film.title, lang)}</span>
          <span className="cassette__year">{film.year}</span>
        </div>
        <div className="cassette__window" aria-hidden="true">
          <span className="cassette__reel cassette__reel--left" />
          <span className="cassette__reel cassette__reel--right" />
        </div>
        <p className="cassette__lines">
          <span>
            {t('music')}: {film.music.map((id) => personName(id, lang)).join(', ')}
          </span>
          <span className="cassette__counter">
            {t('counter')} <Digits value={tape.counter} />
          </span>
        </p>
      </div>
      <div className="cassette__foot" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
    </div>
  )
}

function Digits({ value }: { value: string }) {
  return (
    <span className="digits">
      {value.split('').map((d, i) => (
        <span key={i}>{d}</span>
      ))}
    </span>
  )
}

/** The fold-out card from the cassette case: both sides with counter numbers */
export function CassetteCard({ film, index }: { film: Film; index: number }) {
  const { lang, t } = useLang()
  const ink = inkOf(film)
  const tape = tapeOf(film, index)

  const side = (name: 'A' | 'B', tracks: TapeTrack[]) =>
    tracks.length > 0 && (
      <div className="jcard__side">
        <h3 className="jcard__side-name">
          {t('side')} {name}
        </h3>
        <ol className="jcard__tracks">
          {tracks.map((track) => (
            <li key={track.song.id}>
              <span className="jcard__counter">{track.counter}</span>
              {track.index === index ? (
                <strong aria-current="page">{txt(track.song.title, lang)}</strong>
              ) : (
                <a href={href.song(track.song.id)}>{txt(track.song.title, lang)}</a>
              )}
            </li>
          ))}
        </ol>
      </div>
    )

  return (
    <section
      className="jcard"
      style={{ '--tape-bg': ink.bg, '--tape-fg': ink.fg } as React.CSSProperties}
      aria-labelledby="jcard-title"
    >
      <h2 id="jcard-title" className="jcard__title">
        {t('onThisCassette')}
      </h2>
      <div className="jcard__sides">
        {side('A', tape.sideA)}
        {side('B', tape.sideB)}
      </div>
    </section>
  )
}

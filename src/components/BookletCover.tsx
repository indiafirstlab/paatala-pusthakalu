import { filmHasLyrics, personName, priceFor, txt, type Film } from '../data'
import { inkOf, printOf, printStyle } from '../data/print'
import { useLang } from '../i18n'

export function BookletCover({ film, size = 'rack' }: { film: Film; size?: 'rack' | 'large' }) {
  const { lang, t } = useLang()
  const ink = inkOf(film)
  const long = txt(film.title, lang).length > 14
  const { crease } = printOf(film)

  return (
    <div
      className={`cover cover--${size}`}
      style={{ '--cover-bg': ink.bg, '--cover-fg': ink.fg, ...printStyle(film) } as React.CSSProperties}
    >
      <div className="cover__photo" aria-hidden="true">
        <span>{film.year}</span>
      </div>
      <h3 className={`cover__title${long ? ' cover__title--long' : ''}`}>{txt(film.title, lang)}</h3>
      <p className="cover__music">
        {t('music')}: {film.music.map((id) => personName(id, lang)).join(', ')}
      </p>
      <span className="cover__strip">{t('allSongs')}</span>
      {filmHasLyrics(film) && <span className="cover__stamp">{t('withLyrics')}</span>}
      {/* staples, yellowing and worn edges sit on top of the ink */}
      <span className="cover__staple cover__staple--top" aria-hidden="true" />
      <span className="cover__staple cover__staple--bottom" aria-hidden="true" />
      <span className="cover__wear" aria-hidden="true" />
      {crease && <span className={`cover__crease cover__crease--${crease}`} aria-hidden="true" />}
      <span className="cover__price">
        <span>{t('price')}</span>
        <strong>{priceFor(film.year)}</strong>
      </span>
    </div>
  )
}

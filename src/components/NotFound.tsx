import { useLang } from '../i18n'
import { href } from '../router'
import { RunningHead } from './PageParts'

/** An empty spot on the string, with the stall's SOLD OUT stamp */
export function NotFound() {
  const { t } = useLang()
  return (
    <main className="spread-wrap">
      <RunningHead trail={[{ label: t('notFoundTitle') }]} />
      <section className="sold-out">
        <span className="clothespin sold-out__pin" aria-hidden="true" />
        <p className="sold-out__stamp">{t('soldOut')}</p>
        <h1 className="sold-out__title">{t('notFoundTitle')}</h1>
        <p className="sold-out__text">{t('notFound')}</p>
        <p className="sold-out__actions">
          <a className="button-ink" href={href.home()}>
            {t('backToStall')}
          </a>
          <a className="button-ink button-ink--green" href={href.lyrics()}>
            {t('songsWithLyrics')}
          </a>
        </p>
      </section>
    </main>
  )
}

import { currentPageUrl, githubIssueUrl, REPO_URL } from '../config'
import { decades, songsWithLyrics } from '../data'
import { decadeLabel, useLang } from '../i18n'
import { href } from '../router'

/** The back flap of the stall: where to go next, how to help, who made it */
export function Footer() {
  const { lang, t } = useLang()
  const page = currentPageUrl()

  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <a href={href.home()} className="site-footer__name">
            {t('siteName')}
          </a>
          <p className="site-footer__tagline">{t('tagline')}</p>
          <span className="site-footer__price" aria-hidden="true">
            <span>{t('price')}</span>
            <strong>{t('priceFree')}</strong>
          </span>
        </div>

        <nav className="site-footer__col" aria-labelledby="footer-decades">
          <h2 id="footer-decades" className="site-footer__heading">
            {t('footerDecades')}
          </h2>
          <ul className="site-footer__links">
            {decades.map((d) => (
              <li key={d}>
                <a href={href.decade(d)}>{decadeLabel(d, lang)}</a>
              </li>
            ))}
            <li>
              <a href={href.lyrics()} className="site-footer__lyrics">
                {t('songsWithLyrics')} ({songsWithLyrics().length})
              </a>
            </li>
          </ul>
        </nav>

        <section className="site-footer__col" aria-labelledby="footer-help">
          <h2 id="footer-help" className="site-footer__heading">
            {t('footerHelp')}
          </h2>
          <p className="site-footer__text">{t('footerSendText')}</p>
          <ul className="site-footer__links site-footer__links--help">
            <li>
              <a href={githubIssueUrl('submit-lyrics.yml')} target="_blank" rel="noreferrer">
                {t('footerIssue')}
              </a>
            </li>
            <li>
              <a href={githubIssueUrl('wrong-details.yml', { page })} target="_blank" rel="noreferrer">
                {t('reportDetails')}
              </a>
            </li>
            <li>
              <a href={githubIssueUrl('bug-report.yml', { page })} target="_blank" rel="noreferrer">
                {t('reportBug')}
              </a>
            </li>
            <li>
              <a href={REPO_URL} target="_blank" rel="noreferrer">
                {t('footerGithub')}
              </a>{' '}
              <span className="site-footer__license">(MIT)</span>
            </li>
          </ul>
        </section>
      </div>

      <div className="site-footer__fine">
        <p>{t('imprint')}</p>
        <p>{t('creditsNote')}</p>
      </div>

      <p className="site-footer__stamp">
        <span>Designed and Developed By</span>
        <a href="https://codingwithrk.com" target="_blank" style={{textDecoration: "none"}}><strong>CodingwithRK</strong></a>
      </p>
    </footer>
  )
}

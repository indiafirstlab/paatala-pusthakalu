import {
  decadeOf,
  getFilm,
  personName,
  priceFor,
  songLinks,
  txt,
  type Film,
} from "../data";
import { printOf, printStyle, relatedFilms } from "../data/print";
import { decadeLabel, useLang } from "../i18n";
import { href } from "../router";
import { BookletCover } from "./BookletCover";
import { Names, Press, SongIndex } from "./common";
import { currentPageUrl, githubIssueUrl } from "../config";
import { NotFound } from "./NotFound";
import { RunningHead } from "./PageParts";

/** An opened booklet: the cover on the left, the contents page on the right */
export function FilmPage({ id }: { id: string }) {
  const { lang, t } = useLang();
  const film = getFilm(id);
  if (!film) return <NotFound />;

  return (
    <main className="spread-wrap">
      <RunningHead
        trail={[
          {
            label: decadeLabel(decadeOf(film.year), lang),
            href: href.decade(decadeOf(film.year)),
          },
          { label: txt(film.title, lang) },
        ]}
      />
      <div className="spread">
        <div className="spread__cover">
          <BookletCover film={film} size="large" />
        </div>
        <article
          className="page page--contents page--stapled page--aged"
          style={printStyle(film)}
        >
          <h1 className="page__film">
            <Press>{txt(film.title, lang)}</Press>
          </h1>
          <p className="page__meta">
            {film.year} &nbsp;|&nbsp; {t("music")}: <Names ids={film.music} />
          </p>
          <h2 className="page__contents-heading">
            <Press>{t("contents")}</Press>
          </h2>
          <SongIndex
            entries={film.songs.map((song, index) => ({ song, film, index }))}
          />
          {songLinks(film.songs[0], film).wikipedia && (
            <p className="source-note">
              {t("creditsFrom")}{" "}
              <a
                href={songLinks(film.songs[0], film).wikipedia!}
                target="_blank"
                rel="noreferrer"
              >
                {t("wikipedia")}
              </a>
            </p>
          )}
          <p className="report-line">
            <a
              href={githubIssueUrl("wrong-details.yml", {
                page: currentPageUrl(),
                title: `[Details] ${film.title.en} (${film.year})`,
              })}
              target="_blank"
              rel="noreferrer"
            >
              {t("detailsWrong")}
            </a>
          </p>
          <Imprint film={film} />
          <p className="page__folio">2</p>
        </article>
      </div>
      <BackCover film={film} />
    </main>
  );
}

/** The publisher's line at the foot of the contents page */
function Imprint({ film }: { film: Film }) {
  const { lang, t } = useLang();
  const { publisher } = printOf(film);
  return (
    <footer className="imprint">
      <p className="imprint__publisher">
        {t("publishedBy")}: <strong>{txt(publisher.name, lang)}</strong>,{" "}
        {txt(publisher.town, lang)}
      </p>
      <p>
        {t("firstPrint")}: {film.year}
      </p>
      <p>{t("availableAt")}</p>
    </footer>
  );
}

/** The back cover: crowded little ads for more booklets, as the old ones had */
function BackCover({ film }: { film: Film }) {
  const { lang, t } = useLang();
  const { publisher } = printOf(film);
  const ads = relatedFilms(film, 4);
  const pubName = `${txt(publisher.name, lang)}, ${txt(publisher.town, lang)}`;

  return (
    <section
      className="back-cover page--aged"
      style={printStyle(film)}
      aria-labelledby="back-cover-title"
    >
      <p className="back-cover__label">{t("backCover")}</p>
      <h2 id="back-cover-title" className="back-cover__title">
        <Press>{t("alsoAvailable")}</Press>
      </h2>
      <div className="back-cover__ads">
        {ads.map((f, i) => (
          <a key={f.id} className={`ad ad--${i % 4}`} href={href.film(f.id)}>
            <span className="ad__title">{txt(f.title, lang)}</span>
            <span className="ad__line">
              {t("music")}:{" "}
              {f.music.map((id) => personName(id, lang)).join(", ")}
            </span>
            <span className="ad__line">
              {f.year}, {f.songs.length} {t("songsCount")}
            </span>
            <span className="ad__price">
              {t("price")} {priceFor(f.year)}
            </span>
          </a>
        ))}
        <div className="ad ad--wholesale">
          <span className="ad__title">{t("adWholesaleTitle")}</span>
          <span className="ad__line">{t("adWholesale")}</span>
          <span className="ad__line ad__from">{pubName}</span>
        </div>
        <div className="ad ad--agents">
          <span className="ad__title">{t("adAgentsTitle")}</span>
          <span className="ad__line">{t("adAgents")}</span>
        </div>
      </div>
      <p className="back-cover__note">{t("madeUpPublisher")}</p>
    </section>
  );
}

import { useEffect, useState } from "react";
import {
  decadeOf,
  getSong,
  pageOf,
  parseLyrics,
  songLinks,
  txt,
  type Lang,
  type LyricsSection,
} from "../data";
import { decadeLabel, useLang } from "../i18n";
import { href } from "../router";
import { LyricsBadge, Names, Press } from "./common";
import { Cassette, CassetteCard } from "./Cassette";
import { currentPageUrl, githubIssueUrl } from "../config";
import { NotFound } from "./NotFound";
import { RunningHead } from "./PageParts";
import { requestSong, useRadioTrack } from "../data/radio";
import { SubmitLyrics } from "./SubmitLyrics";

type LyricsState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "ready"; sections: LyricsSection[]; source?: string; lang: Lang };

async function fetchLyrics(songId: string, lang: Lang): Promise<string | null> {
  try {
    const res = await fetch(
      `${import.meta.env.BASE_URL}lyrics/${lang}/${songId}.txt`,
    );
    if (!res.ok) return null;
    const text = await res.text();
    // A dev server answers unknown paths with index.html, so check it is really a lyrics file
    if (/^\s*<!doctype html/i.test(text)) return null;
    return text;
  } catch {
    return null;
  }
}

/** Load lyrics in the chosen language, falling back to the other one */
function useLyrics(songId: string, lang: Lang): LyricsState {
  const key = `${songId}:${lang}`;
  const [state, setState] = useState<{ key: string; value: LyricsState }>({
    key,
    value: { status: "loading" },
  });

  useEffect(() => {
    let cancelled = false;
    const other: Lang = lang === "te" ? "en" : "te";
    (async () => {
      for (const l of [lang, other]) {
        const text = await fetchLyrics(songId, l);
        if (cancelled) return;
        if (text?.trim()) {
          setState({
            key,
            value: { status: "ready", ...parseLyrics(text), lang: l },
          });
          return;
        }
      }
      setState({ key, value: { status: "missing" } });
    })();
    return () => {
      cancelled = true;
    };
  }, [key, songId, lang]);

  return state.key === key ? state.value : { status: "loading" };
}

function sourceName(url: string, t: (k: "wikisource") => string) {
  try {
    const host = new URL(url).hostname;
    return host.endsWith("wikisource.org") ? t("wikisource") : host;
  } catch {
    return url;
  }
}

export function SongPage({ id }: { id: string }) {
  const { lang, t } = useLang();
  const entry = getSong(id);
  const lyrics = useLyrics(id, lang);
  const onRadio = useRadioTrack(id);
  if (!entry) return <NotFound />;

  const { song, film, index } = entry;
  const prev = film.songs[index - 1];
  const next = film.songs[index + 1];
  const links = songLinks(song, film);

  return (
    <main className="spread-wrap">
      <RunningHead
        trail={[
          {
            label: decadeLabel(decadeOf(film.year), lang),
            href: href.decade(decadeOf(film.year)),
          },
          { label: txt(film.title, lang), href: href.film(film.id) },
          { label: txt(song.title, lang) },
        ]}
      />
      <article className="page page--song">
        <Cassette film={film} index={index} />
        <h1 className="song-title">
          <Press>{txt(song.title, lang)}</Press>
        </h1>
        <p className="song-title__badge">
          <LyricsBadge songId={song.id} size="large" />
        </p>

        <dl className="credits">
          <div>
            <dt>{t("film")}</dt>
            <dd>
              <a className="name-link" href={href.film(film.id)}>
                {txt(film.title, lang)}
              </a>{" "}
              ({film.year})
            </dd>
          </div>
          <div>
            <dt>{t("music")}</dt>
            <dd>
              <Names ids={film.music} />
            </dd>
          </div>
          <div>
            <dt>{t("lyricist")}</dt>
            <dd>
              <Names ids={song.lyricists} />
            </dd>
          </div>
          <div>
            <dt>{t("singers")}</dt>
            <dd>
              <Names ids={song.singers} />
            </dd>
          </div>
        </dl>

        <p className="report-line">
          <a
            href={githubIssueUrl("wrong-details.yml", {
              page: currentPageUrl(),
              title: `[Details] ${song.title.en} – ${film.title.en} (${film.year})`,
            })}
            target="_blank"
            rel="noreferrer"
          >
            {t("detailsWrong")}
          </a>
        </p>

        {onRadio && (
          <button type="button" className="radio-request" onClick={() => requestSong(song.id)}>
            <span aria-hidden="true">📻</span> {t("radioPlaySong")}
          </button>
        )}

        <p className="song-links">
          <a href={links.youtube} target="_blank" rel="noreferrer">
            {t("listenYoutube")}
          </a>
          {lyrics.status !== "ready" && (
            <a href={links.lyrics} target="_blank" rel="noreferrer">
              {t("findLyrics")}
            </a>
          )}
          {links.wikipedia && (
            <a href={links.wikipedia} target="_blank" rel="noreferrer">
              {t("creditsFrom")} {t("wikipedia")}
            </a>
          )}
        </p>

        <div
          className="lyrics"
          lang={lyrics.status === "ready" ? lyrics.lang : undefined}
        >
          {lyrics.status === "loading" && (
            <p className="lyrics__note">{t("loading")}</p>
          )}
          {lyrics.status === "missing" && (
            <div className="lyrics__note">
              <p>{t("lyricsMissing")}</p>
              <p className="lyrics__howto">{t("lyricsElsewhere")}</p>
            </div>
          )}
          {lyrics.status === "ready" &&
            lyrics.sections.map((section, i) => (
              <section key={i} className="lyrics__section">
                {section.heading && (
                  <h2 className="lyrics__heading">{section.heading}:</h2>
                )}
                {section.lines.map((line, j) => (
                  <p key={j}>{line}</p>
                ))}
              </section>
            ))}
          {lyrics.status === "ready" && lyrics.source && (
            <p className="source-note">
              {t("lyricsFrom")}{" "}
              <a href={lyrics.source} target="_blank" rel="noreferrer">
                {sourceName(lyrics.source, t)}
              </a>
            </p>
          )}
        </div>

        <SubmitLyrics key={song.id} song={song} film={film} />

        <CassetteCard film={film} index={index} />

        <nav className="page-turn" aria-label={t("contents")}>
          {prev ? (
            <a href={href.song(prev.id)} rel="prev">
              <small>{t("prevSong")}</small>
              {txt(prev.title, lang)}
            </a>
          ) : (
            <span />
          )}
          {next && (
            <a href={href.song(next.id)} rel="next" className="page-turn__next">
              <small>{t("nextSong")}</small>
              {txt(next.title, lang)}
            </a>
          )}
        </nav>
        <p className="page__folio">{pageOf(index)}</p>
      </article>
    </main>
  );
}

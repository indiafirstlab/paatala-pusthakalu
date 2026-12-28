# పాటల పుస్తకాలు · Paatala Pustakalu

Telugu film songs from the 80s to today, in the style of the cheap song booklets sold at
bus stands in the 90s: newsprint pages, process-ink covers, booklets hanging on strings
in a wooden stall.

- **2,337 films and 13,752 songs**, with singers, lyricists and music directors
- **Telugu first**, with an English switch
- **Lyrics** for public-domain songs, and a way for anyone to send more
- Open source under the [MIT License](LICENSE)

Designed and Developed By CodingwithRK.

---

## Contents

- [What is on the site](#what-is-on-the-site)
- [Run it locally](#run-it-locally)
- [Project layout](#project-layout)
- [Where the songs come from](#where-the-songs-come-from)
- [Lyrics](#lyrics)
- [The printed look](#the-printed-look)
- [Reporting problems](#reporting-problems)
- [License and credits](#license-and-credits)

## What is on the site

| Page | Address | What it shows |
|---|---|---|
| Stall (home) | `#/` | A wooden stall with one string of booklets per decade, two booklets from every year |
| Decade | `#/decade/1990` | Every booklet of a decade, one string per year, with year tabs |
| Booklet | `#/film/<id>` | The cover, the contents page (విషయ సూచిక), the publisher's line and a back cover of ads |
| Song | `#/song/<id>` | A cassette with side and tape counter, the చిత్రం / సంగీతం / రచన / గానం box, the lyrics, and the cassette's track card |
| Artist | `#/person/<id>` | A singer's, lyricist's or composer's songs, grouped by film |
| Search | `#/search?q=…` | Songs by title, film, year or person, in Telugu or English |
| Songs with lyrics | `#/lyrics` | Every song whose lyrics are on the site |

Every song shows a green **సాహిత్యం ఉంది** (lyrics available) or red **సాహిత్యం లేదు**
(no lyrics yet) badge, and booklets with lyrics get a green stamp on the cover. The site uses
hash addresses, so it is fully static: no server, no database.

## Run it locally

Needs Node.js 20.11 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check and build the static site into dist/
npm run preview    # serve dist/ to check the build
npm run lint
```

## Project layout

```
public/
  data/films.json, people.json   song credits (built by the import script)
  lyrics/te/<song-id>.txt         lyrics in Telugu script
  lyrics/en/<song-id>.txt         lyrics in English letters
src/
  components/                     pages and pieces (Header, Footer, BookletCover, Cassette, Stall, …)
  data/index.ts                   loading, lookups and search
  data/print.ts                   each booklet's ink colours, print flaws and publisher
  i18n.tsx                        all Telugu and English text
  router.ts                       hash routes
  styles.css                      the whole look
api/submit-lyrics.js              Vercel Function: the website's lyrics form → GitHub issue
scripts/                          Wikipedia import, lyrics checklist, lyrics issue → pull request
data/                             hand-made films and people, and the lyrics checklist
.github/                          issue forms, pull request template, lyrics workflow, Dependabot
```

## Where the songs come from

`public/data/films.json` and `public/data/people.json` are built from English Wikipedia: every
Telugu film from 1980 to this year that has a soundtrack listing, with song titles, singers,
lyricists and music directors. Telugu titles and names come from the matching Telugu Wikipedia
article where one exists; the rest show in English.

```bash
npm run import:wikipedia                 # re-uses pages already saved in .wiki-cache/
npm run import:wikipedia -- --refresh    # fetch everything again (about 15 minutes)
```

Only credits are imported, never lyrics. Every booklet links to its Wikipedia article, and every
song page links to a YouTube search and a lyrics search, so people can hear the song and read it
where it is published.

**Fixing or adding films by hand:** edit `data/curated-films.json` and `data/curated-people.json`,
then run the import again. Hand-made entries add Telugu titles, keep the song ids that lyrics files
use, and add films Wikipedia has no song list for. Where Wikipedia has the film, its credits win.

## Paatala Radio

The transistor radio in the corner is one station that plays all day and all night. Every visitor
hears the same song at the same second. There is no server behind it: the playlist is shuffled
afresh for each round, and the clock decides where in the round the station is. The sound comes
from YouTube's embedded player, so the site never hosts audio.

The songs on air are listed in `public/data/radio.json`, by song id:

```json
"sita-ramam-2022--kaanunna-kalyanam": { "yt": "jwY0wDCQt4s", "sec": 206 }
```

`yt` is the YouTube video id and `sec` is its length in seconds.

To fill the radio, put a YouTube Data API v3 key in `.env.local` as `YOUTUBE_API_KEY` and run
`npm run radio:find`. It reads the full upload lists of the official Telugu music labels (Aditya,
Lahari, T-Series, Sony Music South, Mango, Saregama and others) and takes a video for a song when
its title names both the song and the film. Then it drops anything YouTube won't embed. All the
channels fit in one day's free quota. `--search 90` then searches YouTube for up to 90 songs
still missing, and `--dry-run` shows the matches without writing anything. Matching is by
names, so check `git diff` before you commit. Entries made by hand are kept.

## Lyrics

Lyrics are plain text files, loaded only when someone opens the song:

```
public/lyrics/te/<song-id>.txt   Telugu script
public/lyrics/en/<song-id>.txt   English letters
```

The song id is the end of the song page's address, after `#/song/`. If one language is missing,
the page shows the other. A line in square brackets starts a section, and a blank line separates
stanzas. An optional first line names the source:

```
# source: https://te.wikisource.org/wiki/...

[పల్లవి]
first line
second line

[చరణం 1]
...
```

The badges update by themselves: a small Vite plugin in `vite.config.ts` lists the files in
`public/lyrics/`, so a new file shows its green badge on the next reload and in the next build.

`npm run lyrics:todo` writes `data/lyrics-todo.csv`, a checklist of every song still without lyrics.

> Film lyrics belong to their writers and music labels. Add only lyrics that are in the public
> domain (Annamayya, Tyagaraja, Ramadasu and other old poets), written by the person sending them,
> or shared with permission. The 50 included so far are public-domain texts from Telugu Wikisource.

### Lyrics from contributors

People can send lyrics without knowing git. See [CONTRIBUTING.md](CONTRIBUTING.md) for their side.

1. On a song page someone presses **ఈ పాట సాహిత్యం పంపండి** (send the lyrics of this song), or
   fills in the **Submit lyrics** issue form on GitHub.
2. The website's form posts to `api/submit-lyrics.js`, which opens a `[Lyrics]` issue written
   exactly like the GitHub form's.
3. The **Lyrics submission** workflow checks the issue (the song exists, each lyrics box has the
   right letters, the permission box is ticked), commits `public/lyrics/te/<song-id>.txt` and/or
   `public/lyrics/en/<song-id>.txt` to a branch named `lyrics/<song-id>`, and opens one pull
   request that closes the issue. Telugu and English sent together arrive in the same pull request.
4. You review and merge. The song turns green on the next deploy.

If something is wrong, the workflow explains it in a comment on the issue instead.

| Piece | File |
|---|---|
| GitHub issue form | `.github/ISSUE_TEMPLATE/submit-lyrics.yml` |
| Issue → branch → pull request | `.github/workflows/lyrics-submission.yml`, `scripts/lyrics-from-issue.mjs` |
| Checks shared by the workflow and the website | `scripts/lyrics-submission.mjs` |
| Website form | `src/components/SubmitLyrics.tsx` |
| Website → GitHub issue | `api/submit-lyrics.js` |

## The printed look

- **Covers** (`src/components/BookletCover.tsx`, `src/data/print.ts`): process-ink colours, a
  halftone disc where the star's photo would be, the price starburst, and per-booklet print flaws:
  slipped colour plates, paper yellowed by age (older films more), worn edges, rusty staples and
  the odd dog-eared corner. All of it comes from the film id, so a booklet looks the same every visit.
- **Publisher and back cover:** each booklet has a small-town publisher and a back cover of ads for
  related booklets. The publishers and ads are made up, and the back cover says so.
- **Cassette** (`src/components/Cassette.tsx`): songs split into side A and side B with tape-counter
  numbers; the tape moves from the left reel to the right as you go through a side.
- **Stall** (`src/components/Stall.tsx`): tin roof, plank wall, posts and counter shelf.
- **Letterpress titles** (`Press` in `src/components/common.tsx`): whole words sit a little crooked
  with uneven ink, so Telugu letters stay joined.
- **Header and footer:** a painted tin signboard on ropes with live counts, a wooden counter for the
  search, and a perforated footer with the maker's rubber stamp.

Fonts: Ravi Prakash and Suranna for Telugu, Alfa Slab One and Old Standard TT for English, from
Google Fonts.

## Reporting problems

Use the issue forms at <https://github.com/indiafirstlab/paatala-pusthakalu/issues/new/choose>:

- **Bug report:** something on the site is broken or looks wrong
- **Wrong song details:** a film, title, singer, lyricist, music director or year is wrong
- **Submit lyrics:** see [CONTRIBUTING.md](CONTRIBUTING.md)
- **Idea:** something new for the site

The site links to these too: the footer has "report a problem", and song and booklet pages have
"something wrong in these details?", which opens the form with the page already filled in.

Security problems go privately through GitHub, not as issues: see [SECURITY.md](SECURITY.md).

## License and credits

- **Code:** [MIT License](LICENSE).
- **Song credits** in `public/data/`: from English Wikipedia, under
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Lyrics** in `public/lyrics/`: public domain or shared with permission; each file names its source.
- Songs, recordings, films and artwork belong to their owners.

Designed and Developed By **CodingwithRK**.

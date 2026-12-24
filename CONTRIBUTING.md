# Contributing lyrics / సాహిత్యం చేర్చడం

Thank you for helping fill the booklets! There are three ways to send lyrics, from easiest to most hands-on.
Every one of them ends as a pull request that a maintainer reviews before it goes on the site.

## What can be added

Only lyrics that are:

- in the **public domain**: Annamayya, Tyagaraja, Ramadasu, Kshetrayya, Jayadeva, Adi Shankara and other old poets,
- **written by you**, or
- shared **with permission** from the writer or the music label.

Most Telugu film lyrics belong to their writers and music labels. Please do not copy them from lyrics websites.

## 1. On the website (no GitHub account)

Open the song's page and press **ఈ పాట సాహిత్యం పంపండి / Send the lyrics of this song**.
Fill in the Telugu box, the English letters box, or both, tick the box and send.
Both languages go into one review. You will get a link to follow it.

## 2. On GitHub (issue form)

Open **Issues → New issue → Submit lyrics**, or use the "Send on GitHub" link on a song page,
which fills in the song for you. Give the song id: the end of the song page address, after `#/song/`.
The form has a Telugu box and an English letters box: fill one or both in the same issue.

## 3. A pull request

Create `public/lyrics/te/<song-id>.txt` (Telugu script) or `public/lyrics/en/<song-id>.txt`
(English letters) and open a pull request.

```
# source: https://te.wikisource.org/wiki/...   ← optional, where the words come from

[పల్లవి]
first line
second line

[చరణం 1]
...
```

A line in square brackets starts a section; a blank line separates stanzas.

## What happens after you send

1. An issue titled `[Lyrics] …` is opened (by you on GitHub, or by the website for you).
2. The **Lyrics submission** GitHub Action checks it: the song exists, each box has the right letters, the box is ticked.
3. It commits the Telugu and/or English file to a branch named `lyrics/<song-id>` and opens a pull request that closes the issue.
4. A maintainer checks the words and merges. The site shows the green badge on the next deploy.

If something is wrong, the Action explains it in a comment on the issue.

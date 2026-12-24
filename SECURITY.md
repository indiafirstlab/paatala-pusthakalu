# Security

## Reporting a problem

Please **do not open a public issue** for a security problem.

Report it privately on GitHub instead:
**[Report a vulnerability](https://github.com/indiafirstlab/paatala-pusthakalu/security/advisories/new)**
(Security tab → Report a vulnerability).

Include what you found, how to reproduce it, and what someone could do with it.
We will reply within a week, keep you updated while it is fixed, and credit you
in the advisory unless you would rather stay anonymous.

## What is in scope

- The website and its pages
- `api/submit-lyrics.js`, the function that turns the website's lyrics form into a GitHub issue
- `.github/workflows/lyrics-submission.yml` and `scripts/lyrics-from-issue.mjs`, which turn
  lyrics issues into pull requests
- The import and build scripts in `scripts/`

Examples worth reporting: running code through a lyrics submission or an issue,
getting the website's GitHub token to do more than open an issue, or making the
lyrics workflow write outside `public/lyrics/`.

## Not in scope

- Wrong song details or lyrics: use the issue forms
- Spam through the lyrics form, unless it gets past the checks in a way that causes harm
- Problems in GitHub, Vercel or other services themselves: report those to them

## Dependencies

Dependabot watches the npm packages and GitHub Actions (`.github/dependabot.yml`) and opens pull
requests for security fixes and weekly updates. A problem in a dependency itself should be
reported to that project.

## Supported versions

Only the live site and the `main` branch get fixes.

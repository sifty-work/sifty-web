# Rules for agents

This repository holds the Sifty frontend. The rules for all agents working
here are those of the server repository:

- AGENTS.md: https://github.com/sifty-works/sifty-server/blob/main/AGENTS.md
- Architecture: https://github.com/sifty-works/sifty-server/blob/main/docs/ARCHITECTURE.md
- Behaviour: https://github.com/sifty-works/sifty-server/tree/main/docs/behaviour

The frontend knows only the HTTP interface description: `api/openapi.yaml`.
It does not reach into the server repository's source code, database or
internal packages. Update `api/openapi.yaml` with `npm run sync-api`.

A working copy uses the main checkout's `node_modules`; a branch that changes
`package.json` runs `npm ci` in its own working copy.

## Appearance

How the frontend looks is set by the design system in `design/`: its `README.md` holds the rules and their exceptions, `tokens.css` and `tokens.json` the values. A change to `design/` goes through a pull request like any other change.

## Changes and releases

- `main` is always releasable. Nobody pushes commits to it directly; the releaser pushes only the release tag.
- One feature, one branch, one pull request. Fixes and chores also go through a pull request. Name a branch descriptively, without a prefix or a number (for example `place-typeahead`); the commit title says whether it is a feature or a fix.
- Open a pull request only when the card can be merged as it stands: the cards it depends on are in main, its API types are generated from main, and its preview, if any, is done.
- A pull request merges only after CI is green (until CI exists: after `npm run check` and `npm run build` pass), an independent reviewer has approved it, and `bot:Speccer` gives "ready"; its verdict stays in the chat, never in GitHub. Merge by squash.
- A new feature that users can see ships behind a feature flag that is off by default. The server reports the flags; the client hides whatever is off.
- Releases are cut from `main` (see README). Old release branches are not continued.

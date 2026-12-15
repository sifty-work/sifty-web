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

- Changes are made by the development process the server repository's `docs/PROCESS.md` describes.
- `main` is always releasable. It is protected on GitHub for everyone, administrators included: a change reaches it only through a pull request whose required check passes. The release pushes only its tag.
- One change, one branch, one pull request. Name a branch descriptively, without a prefix or a number (for example `place-typeahead`); the commit title says whether it is a feature or a fix.
- Open a pull request only when the change can be merged as it stands: the changes it depends on are in main, and its API types are generated from the server's main branch, or, for a change of the interface, from the server branch that will pin this client. The session that runs the process merges it by squash, only at the head commit the process verified.
- A new feature that users can see ships behind a feature flag that is off by default. The server reports the flags; the client hides whatever is off.
- Releases are cut from `main` (see README). Old release branches are not continued.

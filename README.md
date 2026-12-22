# sifty-web

The TypeScript frontend for Sifty, a local job application manager.

The frontend communicates with a Sifty server over its HTTP API; it knows only
`api/openapi.yaml` — a copy of the server's interface description. The server
repository is at https://github.com/sifty-works/sifty-server.

## Running against a local server

Install dependencies:

```
npm ci
```

Start a Sifty server in offline mode on a fixture data folder (see the server
repository for how to start one), then start the dev server:

```
npm run dev
```

The dev server listens on port 5173 and forwards `/api` requests to
`http://127.0.0.1:7300`. To use a different server port, set the
`SIFTY_API_PORT` environment variable before starting:

```
SIFTY_API_PORT=9000 npm run dev
```

## Keeping the API schema up to date

`api/openapi.yaml` is a pinned copy of the server's interface description.
When the server description changes, copy it and regenerate the TypeScript
types:

```
npm run sync-api -- <path-to-sifty-server>
```

This copies `api/openapi.yaml` from the server checkout and regenerates
`src/api/schema.gen.ts`. Commit both files together.

`npm run check` fails when `src/api/schema.gen.ts` is stale against the local
`api/openapi.yaml`.

## Releasing

Build and pack a release archive:

```
npm run release -- <version>
```

This runs `npm run check`, `npm run build` and all e2e tests
(`npm run e2e -- --all`), and stops if any of them fails. It then writes the
SHA-256 of `api/openapi.yaml` into `dist/api.sha256`, and produces:

- `release/sifty-web-<version>.tar.gz`: the dist contents with `index.html`
  at the archive root.
- `release/sifty-web-<version>.sha256`: the SHA-256 checksum of the archive.

To publish, create a GitHub release tagged `v<version>` on
`sifty-works/sifty-web` and attach both files from `release/`. The server
pins the web client by version and checksum using those two files.

## Checks

```
npm run check   # TypeScript type check and schema freshness check
npm run build   # production build
npm run e2e -- e2e/<name>.test.mjs   # browser tests of the built client, after npm run build. Run the e2e tests you changed, by name. Locally, all tests run only in an audit or a production release. GitHub runs them all on every push, and a merge waits for that full run to pass.
```

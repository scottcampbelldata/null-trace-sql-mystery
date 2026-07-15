# NULL TRACE — The Silent Minute

![NULL TRACE — The Silent Minute](public/og.png)

An original, cinematic SQL mystery set aboard the orbital casino Nadir-9.

At 02:17 station time, every camera went dark for exactly sixty seconds. When
the grid returned, the priceless Mnemosyne memory archive was gone. The player
must interrogate the station's evidence database, expose falsified records, and
name the architect of the heist.

## Play

The latest hosted build is available at
[null-trace-nadir9-0217.scottcampbell8419138.chatgpt.site](https://null-trace-nadir9-0217.scottcampbell8419138.chatgpt.site).

## Features

- Real SQLite queries executed in the browser with `sql.js`
- Eight linked evidence tables with an original mystery dataset
- Five progressive leads covering filters, ranges, joins, aliases, and
  multi-table matching
- Tiered hints that teach the SQL concept before revealing a full query
- Evidence tracking, local progress saving, and a final accusation
- Responsive, keyboard-accessible neon-noir interface
- Read-only query protection so the case database cannot be altered

## Run locally

Requirements: Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by the development server.

## Verify the project

```bash
npm test
```

The test command creates a production build, verifies the rendered game shell,
loads the seeded SQLite database, and checks that every intended solution query
recovers its required evidence.

## Project structure

- `app/page.tsx` — mystery data, objectives, SQL runner, and game state
- `app/globals.css` — complete visual system and responsive layout
- `public/sql-wasm.wasm` — local SQLite WebAssembly runtime
- `public/og.png` — social preview artwork
- `tests/game.test.mjs` — render and mystery-path verification

## Built with

React 19, TypeScript, vinext, Vite, Tailwind CSS, Cloudflare Workers, and
`sql.js`.

NULL TRACE and The Silent Minute are original concepts created for this
project.

# dockista demo for Angular

An FX and rates dealing desk built with [dockista](https://github.com/dockista/dockista) and Angular 21: standalone components, signals, no
Zone.js. All data is simulated in the browser.

**[Try it in the browser](https://dockista.github.io/dockista-angular-demo/)** · [Run it](#run-it) · [What to try](#what-to-try) · [Documentation](docs/README.md) · [dockista](https://github.com/dockista/dockista)

[![CI](https://github.com/dockista/dockista-angular-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/dockista/dockista-angular-demo/actions/workflows/ci.yml)

[![FX and rates: dealing tiles, deals, spot chart, request for quote and size ladder](public/fx.webp)](https://dockista.github.io/dockista-angular-demo/fx/)

## Run it

```bash
pnpm install
pnpm dev       # http://localhost:5175
pnpm test
pnpm build     # static files in ./dist, for any path on any web server
```

You need Node.js 22.18 or newer and pnpm 10.

## What to try

- Click a price in a tile. The deal appears in the list, in the spot chart and in the exposure.
- Click a price above 25M in the size ladder. A bank answers with a quote that is firm for 12 seconds.
- In the workspace Exposure, hedge the currency that is over its limit.
- Choose a central bank or a currency. The curve, the forward points and the prices follow.
- Drag a tab: onto a field of the compass, between two tabs, onto a splitter, or with Shift to let it float.
- Pop a panel out into a browser window. What you have typed into it goes along.
- Switch between the workspaces. Each one remembers how you left it.
- Ctrl+K finds a panel, Ctrl+F7 docks the current one with the arrow keys.

## Use it for your own app

1. Copy `src/shell`. It wires everything dockista can do: windows, workspaces, theme, undo, search, menus.
2. Write a `desk` with your panels and layouts, as in `src/fx/desk.ts`.
3. Set your colours in a `theme.css`.

[Add a panel or a desk](docs/add-a-panel.md) shows each step. Working with an AI agent? It finds what it needs in
[AGENTS.md](AGENTS.md).

Besides dockista and Angular there are no runtime dependencies: the charts are drawn on a canvas, the icons are
paths, and the fonts are those of the system.

## License

[MIT](LICENSE)

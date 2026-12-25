# For AI agents

A showcase desk (FX and rates) for the docking library [dockista](https://github.com/dockista/dockista), in Angular. People
copy this code, so it has to be a good example.

## Commands

```bash
pnpm install
pnpm dev      # http://localhost:5175
pnpm test     # node --test, no browser
pnpm build     # type check and build, run it before you say it is done
```

## Map

| Path | What |
| --- | --- |
| `src/fx/desk.ts` | panels, icons, workspaces and the shared data of the desk. Start here |
| `src/fx/panels` | one file per panel |
| `src/fx/theme.css` | its colours, light and dark |
| `src/shell` | the frame of every desk: windows, workspaces, theme, undo, toolbar, building blocks |
| `tests` | tests of the data |
| `docs` | [how it is built](docs/architecture.md), [add a panel](docs/add-a-panel.md), [put it online](docs/deploy.md) |

## Rules

- **No new dependencies.** No library for charts, icons, dates, state or styles. Draw charts on the canvas of `src/shell`.
- Data is simulated and invented. No real persons, no copied design.
- Data modules know neither the framework nor the DOM, and are tested with `node --test`. Node only strips the types: no enums and no
  parameter properties there, and imports with `.ts`.
- Every colour comes from a variable in `theme.css`, never a value in a panel. Look at light and dark.
- Contrast at least 4.5 to 1. Colour never says something alone. No text below 11px, numbers right aligned with tabular figures.
- What the user types goes into the panel state, not into a variable, or it is lost when the panel moves to a window.
- A panel has to look right at 260px width and in a large window.
- Interface texts are English, short and in sentence case.
- `src/shell/shell.ts` is the same file in the React, Vue and Angular demos. Keep it free of the framework.

## Traps

- A changed workspace does not show up if the browser has a saved one. Press reset in the toolbar, or clear `dockista-demo:*` in localStorage.
- The code runs again in every popped-out window. Start timers and connections only in `createData`, which runs in the main window.
- dockista calls its listeners in the next frame. `engine.flush()` does it now.
- `addPanel` and other commands from code cannot be undone by the user unless they carry `origin: 'user'`.

## dockista

The API is in the READMEs of the packages: [core](https://github.com/dockista/dockista/blob/main/packages/core/README.md),
[dom](https://github.com/dockista/dockista/blob/main/packages/dom/README.md),
[popout](https://github.com/dockista/dockista/blob/main/packages/popout/README.md),
[angular](https://github.com/dockista/dockista/blob/main/packages/angular/README.md). The types in `node_modules/@dockista/*/dist` have
comments on every option.

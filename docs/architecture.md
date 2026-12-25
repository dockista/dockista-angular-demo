# How it is built

```
src/shell/       the frame of every desk: windows, workspaces, theme, undo, toolbar, building blocks
src/fx/data/     dates, curves, quotes and the market, in plain TypeScript and tested
src/fx/panels/   one component per panel
src/fx/          theme.css with the colours, desk.ts with the workspaces
fx/              the page
```

`src/shell/shell.ts` is the place to start for your own app. It creates the engine and the renderer
with all optional features and knows nothing of Angular. `src/fx/main.ts` gives both to `<dockista>`.

The components are standalone, use signals only and run without Zone.js. The market is a plain object with a
`subscribe` function, because all browser windows share it. `live()` in `src/fx/desk.ts` turns it into a signal.
What a user types is kept with `api.setState`, so it is part of the layout.

Besides dockista and Angular there are no runtime dependencies: the charts are drawn on a canvas, the icons
are paths, and the fonts are those of the system. Angular needs `rxjs`, the code here does not use it.

## The shell

| File in `src/shell` | What it does |
| --- | --- |
| `shell.ts` | windows, workspaces, theme, undo. Knows nothing of Angular, and is the same file in the React and Vue demos |
| `parts.ts` | toolbar, icons, segmented control, a number that lights up |
| `canvas.ts` | a sharp canvas that follows size and theme |
| `shell.css` | the look all desks share |

`createShell` creates the engine, the renderer with all optional features, and undo. It saves each workspace as the user
leaves it, under `dockista-demo:<desk>` in localStorage. Only what the user did is saved and can be undone, not what
the code did.

## Windows

The pop-out button opens the same page in a new window, so the code runs once in each. `shell.isChild` says which one it
is. A popped-out window has no toolbar, shows only its panels, and takes the data of the window that opened it:
all windows show the same prices.

## Data

The data of a desk is plain TypeScript with a `subscribe` function, without a framework and without the DOM. That is why
`node --test` can test it, and why several windows can share it. Random numbers have a fixed seed, so the first picture is
the same after every reload.

To connect real data, replace `createData` in `desk.ts`. The panels only know the functions of that object.

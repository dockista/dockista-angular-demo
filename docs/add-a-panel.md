# Add a panel or a desk

## A panel

1. Write it, one file per panel:

```ts
// src/fx/panels/count.ts
import { ChangeDetectionStrategy, Component, computed } from '@angular/core'
import { live } from '../desk'

@Component({
  selector: 'app-count',
  template: '<div class="empty">{{ count() }} deals</div>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Count {
  protected readonly count = computed(() => live().deals().length)
}
```

2. Give it a title and an icon in `PANELS` in `src/fx/desk.ts`: `count: { title: 'Count', icon: 'list' },`
3. Add the component to `panels` in `src/fx/main.ts`: `count: Count,`. TypeScript complains until you do.

It is in the menu behind every + now. To show it from the start, put its name into a `stack([...])` of a workspace in
`desk.ts`. A workspace you have changed is stored in the browser: press the reset button in the toolbar to see the new one.

**What the user types belongs to the layout.** A panel can have the inputs `state` and `api`. What the user types is set with `api().setState(...)`, so it is saved with the layout and
goes along into another window. See `src/fx/panels/rfq.ts`.

## A desk

1. Copy `src/fx` and the folder `fx/` with its `index.html`, and change the paths in it.
2. Give it an `id` of its own in `createShell`, or both desks share their saved layouts.
3. Add a card to the start page `index.html`.

Vite finds every folder with an `index.html` by itself.

## Colours

`theme.css` sets the same variables for light and dark. `src/shell/shell.css` hands them on to dockista. Text needs a
contrast of 4.5 to 1, also `--text-2` and `--text-3` on `--card`, and green and red never stand alone: there is always a
sign, a word or an arrow.

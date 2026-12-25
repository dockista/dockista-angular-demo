import { signal } from '@angular/core'
import type { LayoutConfig, PanelNodeConfig, StackNodeConfig } from '@dockista/core'
import { accordion } from '@dockista/dom'
import { createShell } from '../shell/shell'
import type { PanelInfo } from '../shell/shell'
import { createMarket } from './data/market.ts'
import type { Market } from './data/market.ts'
import type { Tenor } from './data/dates.ts'

export const PANELS = {
  tiles: { title: 'Dealing', icon: 'grid' },
  matrix: { title: 'Cross rates', icon: 'layers' },
  spot: { title: 'Spot chart', icon: 'chart' },
  ladder: { title: 'Size ladder', icon: 'book' },
  rfq: { title: 'Request for quote', icon: 'clock' },
  blotter: { title: 'Deals', icon: 'list' },
  exposure: { title: 'Exposure', icon: 'wallet' },
  curve: { title: 'Yield curve', icon: 'line' },
  forwards: { title: 'Forward points', icon: 'tape' },
  banks: { title: 'Central banks', icon: 'news' },
  strength: { title: 'Currency strength', icon: 'signal' },
} satisfies Record<string, PanelInfo>
export type PanelType = keyof typeof PANELS

const panel = (type: PanelType, extra: Partial<PanelNodeConfig> = {}): PanelNodeConfig => ({ type: 'panel', id: type, panelType: type, ...PANELS[type], ...extra })
const stack = (types: (PanelType | PanelNodeConfig)[], extra: Partial<StackNodeConfig> = {}): StackNodeConfig =>
  ({ type: 'stack', children: types.map((t) => (typeof t === 'string' ? panel(t) : t)), ...extra })

/** On a low screen a window over the curve would hide half of it. */
const isLow = innerHeight < 800

const workspaces: Record<string, LayoutConfig> = {
  Dealing: {
    root: {
      type: 'row', sizes: [1, { size: 330, unit: 'px', minSize: 260 }],
      children: [
        {
          type: 'column', sizes: [8, 5],
          children: [
            stack([panel('tiles', { pinned: true, closable: false }), 'matrix'], { fill: true }),
            { type: 'row', sizes: [5, 4], children: [stack(['blotter', 'exposure'], { snap: true }), stack(['spot'], { snap: true })] },
          ],
        },
        { type: 'column', sizes: [8, 5], children: [stack(['rfq']), stack(['ladder'])] },
      ],
    },
    edges: { right: { size: 400, collapsed: true, autoHide: true, stack: stack(['strength', 'banks']) } },
  },
  Rates: {
    root: {
      type: 'row', sizes: [1, { size: 380, unit: 'px', minSize: 280 }],
      children: [
        { type: 'column', sizes: [11, 8], children: [stack(['curve'], { fill: true }), { type: 'row', sizes: [5, 4], children: [stack(['forwards']), stack(isLow ? ['spot', 'ladder'] : ['spot'], { snap: true })] }] },
        stack(['banks', 'strength'], { mode: 'accordion', open: ['banks'] }),
      ],
    },
    floating: isLow ? [] : [{ x: 62, y: 112, width: 280, height: 262, root: stack(['ladder']) }],
    edges: { left: { size: 330, collapsed: true, autoHide: true, stack: stack(['rfq', 'blotter']) } },
  },
  Exposure: {
    root: {
      type: 'row', sizes: [5, 4],
      children: [
        { type: 'column', sizes: [11, 8], children: [stack(['exposure'], { fill: true }), stack(['blotter'], { snap: true })] },
        {
          type: 'column', sizes: [7, 6],
          children: [stack(['strength']), stack([panel('matrix', { groupId: 'prices' }), panel('spot', { groupId: 'prices' }), 'banks'], { groups: [{ id: 'prices', title: 'Prices', color: 'cyan' }] })],
        },
      ],
    },
  },
}

export const shell = createShell<Market>({
  id: 'fx', panels: PANELS, workspaces, theme: 'dark', features: [accordion()],
  createData() {
    const market = createMarket()
    market.start()
    return market
  },
})

const market = shell.data
const version = signal(0)
const stop = market.subscribe(() => version.update((v) => v + 1))
// The market of a popped-out window lives on in the main one.
if (shell.isChild) window.addEventListener('pagehide', stop)

/** The market, read again by a template or `computed` with every step. */
export function live(): Market {
  version()
  return market
}

/** Asks for a quote on the selected pair and shows it. */
export function askForQuote(millions: number, tenor?: Tenor): void {
  market.requestQuote(market.selected(), millions, tenor)
  shell.openPanel('rfq')
  shell.engine.flush()
  // In a folded area at the rim only the tab can be seen. A click opens it, as it does for the user.
  const tab = document.querySelector<HTMLElement>('.dk-edge--closed .dk-tab--focused')
  tab?.click()
  tab?.focus()
}

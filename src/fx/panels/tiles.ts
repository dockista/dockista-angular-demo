import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { PanelApi } from '@dockista/dom'
import { num, percent, tone } from '../../shell/format'
import { Segmented, Tick } from '../../shell/parts'
import { LADDER, TILES, TRADABLE } from '../data/market.ts'
import type { Side } from '../data/quotes.ts'
import { live } from '../desk'
import { Rate, brief, pairName } from '../parts'

const SIZES = LADDER.filter((size) => size <= TRADABLE).map((size) => `${size}M`)

@Component({
  imports: [Rate, Segmented, Tick],
  template: `
    <div class="panel scroll">
      <div class="tiles">
        @for (t of tiles(); track t.id) {
          <article class="tile" [class.tile--selected]="t.id === selected()" (click)="select(t.id)">
            <header>
              <button type="button" class="tile__name" [attr.aria-pressed]="t.id === selected()">{{ t.name }}</button>
              <span [class]="tone(t.change)">{{ percent(t.change) }}</span>
            </header>
            <div class="tile__prices">
              <button type="button" [tick]="t.bid" (click)="deal(t.id, 'sell', t.size)" [attr.aria-label]="'Sell ' + t.base + ' ' + num(t.bid, t.digits) + ', ' + t.size">
                <small>Sell {{ t.base }}</small>&ngsp;<app-rate [value]="t.bid" [digits]="t.digits" />
              </button>
              <span class="tile__spread" title="Spread in pips">{{ num(t.pips, 1) }}</span>
              <button type="button" [tick]="t.ask" (click)="deal(t.id, 'buy', t.size)" [attr.aria-label]="'Buy ' + t.base + ' ' + num(t.ask, t.digits) + ', ' + t.size">
                <small>Buy {{ t.base }}</small>&ngsp;<app-rate [value]="t.ask" [digits]="t.digits" />
              </button>
            </div>
            <div class="tile__range" role="img" [attr.aria-label]="'Range of the day ' + num(t.low, t.digits) + ' to ' + num(t.high, t.digits)">
              <span>{{ num(t.low, t.digits - 1) }}</span><i [style.--at]="t.at"></i><span>{{ num(t.high, t.digits - 1) }}</span>
            </div>
            <footer>
              @if (t.id === done.value()?.pair) {
                <p role="status" class="tile__done">{{ done.value()?.text }}</p>
              } @else {
                <div class="segmented--small" [segmented]="sizes" [attr.aria-label]="'Amount in ' + t.base" [value]="t.size" (picked)="resize(t.id, $event)"></div>
              }
            </footer>
          </article>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Tiles {
  /** The amount of each tile. Kept in the layout, so it goes along to another window. */
  readonly state = input<Record<string, string> | null>()
  readonly api = input.required<PanelApi>()

  protected readonly sizes = SIZES
  protected readonly selected = computed(() => live().selected())
  protected readonly done = brief<{ pair: string; text: string }>(2600)

  protected readonly tiles = computed(() => TILES.map((id) => {
    const market = live()
    const { base, digits, mid, open, trail } = market.get(id)
    const size = this.state()?.[id] ?? '5M'
    const [low, high] = [Math.min(...trail), Math.max(...trail)]
    return { id, base, digits, size, low, high, name: pairName(id), change: mid / open - 1, at: (mid - low) / (high - low), ...market.price(id, parseInt(size)) }
  }))

  protected select(pair: string): void {
    live().select(pair)
  }

  protected resize(pair: string, size: string): void {
    this.api().setState({ ...this.state(), [pair]: size })
  }

  protected deal(pair: string, side: Side, size: string): void {
    const { rate } = live().deal(pair, side, parseInt(size))
    this.done.show({ pair, text: `${side === 'buy' ? 'Bought' : 'Sold'} ${size} at ${num(rate, live().get(pair).digits)}` })
  }

  protected readonly num = num
  protected readonly percent = percent
  protected readonly tone = tone
}

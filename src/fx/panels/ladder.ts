import { ChangeDetectionStrategy, Component, computed } from '@angular/core'
import { num } from '../../shell/format'
import { Tick } from '../../shell/parts'
import { LADDER, TRADABLE } from '../data/market.ts'
import type { Side } from '../data/quotes.ts'
import { askForQuote, live } from '../desk'
import { brief, pairName } from '../parts'

@Component({
  imports: [Tick],
  template: `
    <div class="panel ladder">
      <p class="ladder__head"><span>Sell</span><strong>{{ name() }}</strong><span>Buy</span></p>
      <div class="scroll ladder__rows">
        @for (row of rows(); track row.size) {
          <div class="ladder__row" [style.--width]="row.width">
            @if (row.isTradable) {
              <button type="button" [tick]="row.bid" (click)="deal('sell', row.size)" [attr.aria-label]="'Sell ' + row.size + ' million at ' + row.sell">{{ row.sell }}</button>
            } @else {
              <button type="button" class="ladder__ask" (click)="ask(row.size)" [attr.aria-label]="'About ' + row.sell + '. Ask for a quote for ' + row.size + ' million'">{{ row.sell }}</button>
            }
            <span class="ladder__size"><strong>{{ row.size }}M</strong><small>{{ num(row.pips, row.pips < 100 ? 1 : 0) }}</small></span>
            @if (row.isTradable) {
              <button type="button" [tick]="row.ask" (click)="deal('buy', row.size)" [attr.aria-label]="'Buy ' + row.size + ' million at ' + row.buy">{{ row.buy }}</button>
            } @else {
              <button type="button" class="ladder__ask" (click)="ask(row.size)" [attr.aria-label]="'About ' + row.buy + '. Ask for a quote for ' + row.size + ' million'">{{ row.buy }}</button>
            }
          </div>
        }
      </div>
      <p class="note" [class.is-news]="news()" role="status">{{ news() || 'Middle: spread in pips. Above 25M, ask for a quote.' }}</p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Ladder {
  private readonly done = brief<{ pair: string; text: string }>(4000)
  /** Only beside the prices of the same pair. */
  protected readonly news = computed(() => (this.done.value()?.pair === live().selected() ? this.done.value()?.text : ''))
  protected readonly name = computed(() => pairName(live().selected()))
  protected readonly rows = computed(() => {
    const market = live()
    const { id, digits } = market.get(market.selected())
    const prices = LADDER.map((size) => ({ size, ...market.price(id, size) }))
    const widest = prices[prices.length - 1].pips
    return prices.map((p) => ({ ...p, sell: num(p.bid, digits), buy: num(p.ask, digits), width: p.pips / widest, isTradable: p.size <= TRADABLE }))
  })

  protected deal(side: Side, size: number): void {
    const { rate, pair } = live().deal(live().selected(), side, size)
    this.done.show({ pair, text: `${side === 'buy' ? 'Bought' : 'Sold'} ${size}M ${pairName(pair)} at ${num(rate, live().get(pair).digits)}.` })
  }

  protected ask(size: number): void {
    askForQuote(size)
  }

  protected readonly num = num
}

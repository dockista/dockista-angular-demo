import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { PanelApi } from '@dockista/dom'
import { clock, num, short, signed, tone } from '../../shell/format'
import { Segmented } from '../../shell/parts'
import { live } from '../desk'
import { day, pairName } from '../parts'

@Component({
  imports: [Segmented],
  template: `
    <div class="panel deals">
      <div class="panel-head">
        <span class="muted">{{ deals().length }} {{ deals().length === 1 ? 'deal' : 'deals' }}</span>
        <div class="segmented--small" [segmented]="['All pairs', name()]" aria-label="Which deals" [value]="isFiltered() ? name() : 'All pairs'" (picked)="api().setState({ filtered: $event !== 'All pairs' })"></div>
      </div>
      <div class="scroll">
        @if (deals().length) {
          <table class="data">
            <thead><tr><th class="deals__time">Time</th><th>Pair</th><th>Side</th><th class="num">Amount</th><th class="num">Rate</th><th class="num deals__profit">Profit, USD</th><th class="deals__with">With</th><th class="deals__from">Source</th><th class="num deals__date">Value date</th></tr></thead>
            <tbody>
              @for (d of deals(); track d.id) {
                <tr tabindex="0" [attr.aria-selected]="d.pair === selected()" (click)="select(d.pair)" (keydown.enter)="select(d.pair)">
                  <td class="muted deals__time">{{ clock(d.time, false) }}</td>
                  <td class="strong">{{ pairName(d.pair) }}</td>
                  <td [class]="d.side === 'buy' ? 'up' : 'down'">{{ d.side === 'buy' ? 'Buy' : 'Sell' }}</td>
                  <td class="num">{{ short(d.amount) }}</td>
                  <td class="num">{{ num(d.rate, live().get(d.pair).digits) }}</td>
                  <td class="num deals__profit" [class]="tone(d.profit)">{{ signed(d.profit, 0) }}</td>
                  <td class="deals__with">{{ d.client }}</td>
                  <td class="muted deals__from">{{ d.source }}</td>
                  <td class="num muted deals__date">{{ d.tenor === 'Spot' ? '' : d.tenor + ', ' }}{{ day(d.valueDate) }}</td>
                </tr>
              }
            </tbody>
          </table>
        } @else {
          <p class="empty">No deals in {{ name() }} today.</p>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Blotter {
  readonly state = input<{ filtered?: boolean } | null>()
  readonly api = input.required<PanelApi>()

  protected readonly isFiltered = computed(() => this.state()?.filtered === true)
  protected readonly selected = computed(() => live().selected())
  protected readonly name = computed(() => pairName(this.selected()))
  protected readonly deals = computed(() => {
    const market = live()
    return market.deals().filter((d) => !this.isFiltered() || d.pair === this.selected()).map((d) => ({ ...d, profit: market.profitOf(d) }))
  })

  protected select(pair: string): void {
    live().select(pair)
  }

  protected readonly live = live
  protected readonly clock = clock
  protected readonly day = day
  protected readonly num = num
  protected readonly pairName = pairName
  protected readonly short = short
  protected readonly signed = signed
  protected readonly tone = tone
}

import { ChangeDetectionStrategy, Component, computed } from '@angular/core'
import { num, signed } from '../../shell/format'
import { FORWARD_TENORS, today, valueDate } from '../data/dates.ts'
import type { Tenor } from '../data/dates.ts'
import { yearsOf } from '../data/rates.ts'
import { askForQuote, live } from '../desk'
import { day, pairName } from '../parts'

@Component({
  template: `
    <div class="panel forwards">
      <p class="panel-head"><strong>{{ name() }}</strong><span class="muted">{{ reason() }}</span></p>
      <div class="scroll">
        <table class="data compact">
          <thead><tr><th>Tenor</th><th class="forwards__wide">Value date</th><th class="num">Points</th><th class="num">Bid</th><th class="num">Ask</th><th class="num forwards__wide">Per year</th><th><span hidden>Action</span></th></tr></thead>
          <tbody>
            @for (r of rows(); track r.tenor) {
              <tr tabindex="0" [attr.aria-selected]="r.tenor === tenor()" (click)="select(r.tenor)" (keydown.enter)="select(r.tenor)">
                <td class="strong">{{ r.tenor }}</td>
                <td class="muted forwards__wide">{{ r.date }}</td>
                <td class="num strong">{{ signed(r.points, 1) }}</td>
                <td class="num">{{ num(r.bid, r.digits) }}</td>
                <td class="num">{{ num(r.ask, r.digits) }}</td>
                <td class="num muted forwards__wide">{{ signed(r.yearly) }} %</td>
                <td class="num"><button type="button" class="button button--quiet button--small" [attr.aria-label]="'Ask for a quote, ' + r.tenor" (click)="ask(r.tenor); $event.stopPropagation()" (keydown.enter)="$event.stopPropagation()">Ask</button></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Forwards {
  protected readonly tenor = computed(() => live().tenor())
  protected readonly name = computed(() => pairName(live().selected()))
  protected readonly rows = computed(() => {
    const market = live()
    const { id, mid, pip, digits } = market.get(market.selected())
    return FORWARD_TENORS.map((tenor) => {
      const { bid, ask } = market.price(id, 10, tenor)
      const difference = (bid + ask) / 2 - mid
      return { tenor, digits, bid, ask, points: difference / pip, yearly: (difference / mid / yearsOf(tenor)) * 100, date: day(valueDate(id, today(), tenor), true) }
    })
  })
  protected readonly reason = computed(() => {
    const { base, quote } = live().get(live().selected())
    const points = this.rows()[6].points
    return `${points > 0 ? quote : base} pays more interest`
  })

  protected select(tenor: Tenor): void {
    live().selectTenor(tenor)
  }

  protected ask(tenor: Tenor): void {
    askForQuote(10, tenor)
  }

  protected readonly num = num
  protected readonly signed = signed
}

import { ChangeDetectionStrategy, Component, computed } from '@angular/core'
import { num } from '../../shell/format'
import { daysBetween, today } from '../data/dates.ts'
import type { Currency } from '../data/rates.ts'
import { live } from '../desk'
import { day } from '../parts'

@Component({
  template: `
    <div class="scroll banks">
      <ul>
        @for (m of meetings(); track m.currency) {
          <li>
            <button type="button" [attr.aria-pressed]="m.currency === currency()" (click)="select(m.currency)">
              <span class="banks__date"><strong>{{ m.day }}</strong>{{ m.month }}</span>
              <span class="banks__name"><strong>{{ m.bank }}</strong><small>{{ m.currency }}, in {{ m.days }} days</small></span>
              <span class="banks__rate"><strong>{{ num(m.rate) }} %</strong><small>{{ m.likely }}</small></span>
              <span class="odds" aria-hidden="true"><i [style.flex-grow]="m.cut" data-move="cut"></i><i [style.flex-grow]="m.hold"></i><i [style.flex-grow]="m.hike" data-move="hike"></i></span>
            </button>
          </li>
        }
      </ul>
      <p class="note">Bar: chance of a cut on the left, a rise on the right. Dates and odds are made up.</p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Banks {
  protected readonly currency = computed(() => live().currency())
  protected readonly meetings = computed(() => live().meetings().map((m) => {
    const [number, month] = day(m.date).split(' ')
    const [chance, word] = m.cut > m.hike ? [m.cut, 'cut'] : [m.hike, 'rise']
    return { ...m, day: number, month, days: daysBetween(today(), m.date), likely: chance > 50 ? `Cut ${chance} %` : `Hold ${m.hold} %, ${word} ${chance} %` }
  }))

  protected select(currency: Currency): void {
    live().selectCurrency(currency)
  }

  protected readonly num = num
}

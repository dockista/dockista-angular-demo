import { ChangeDetectionStrategy, Component, computed } from '@angular/core'
import { num, percent } from '../../shell/format'
import { pairOf } from '../data/market.ts'
import { CURRENCIES } from '../data/rates.ts'
import { live } from '../desk'

/** Four or five figures that count, whatever the size of the rate. */
const digits = (value: number): number => (value >= 100 ? 2 : value >= 10 ? 3 : value >= 0.1 ? 4 : value >= 0.01 ? 5 : 6)

@Component({
  template: `
    <div class="panel">
      <p class="panel-head muted">One unit of the row in the currency of the column. The tint is the move today.</p>
      <div class="scroll matrix">
        <table>
          <thead>
            <tr><td></td>@for (c of currencies; track c) { <th scope="col" [class.matrix__on]="selected().includes(c)">{{ c }}</th> }</tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.currency) {
              <tr>
                <th scope="row" [class.matrix__on]="selected().includes(row.currency)">{{ row.currency }}</th>
                @for (cell of row.cells; track $index) {
                  <td>
                    @if (cell) {
                      <button type="button" [attr.aria-pressed]="cell.pair === selected()" [attr.aria-label]="cell.label" [title]="cell.move"
                        [style.--heat]="cell.heat" [style.--tone]="cell.tone" (click)="select(cell.pair)">{{ cell.text }}</button>
                    }
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Matrix {
  protected readonly currencies = CURRENCIES
  protected readonly selected = computed(() => live().selected())
  protected readonly rows = computed(() => CURRENCIES.map((currency) => ({
    currency,
    cells: CURRENCIES.map((column) => {
      if (column === currency) return null
      const pair = pairOf(currency, column)
      const { base, mid, open } = live().get(pair)
      const [value, first] = base === currency ? [mid, open] : [1 / mid, 1 / open]
      const change = value / first - 1
      const text = num(value, digits(value))
      return {
        pair, text, move: percent(change), label: `${currency} in ${column}: ${text}, ${percent(change)}`,
        heat: `${Math.min(46, 5 + Math.abs(change) * 4500)}%`, tone: `var(--${change < 0 ? 'down' : 'up'})`,
      }
    }),
  })))

  protected select(pair: string): void {
    live().select(pair)
  }
}

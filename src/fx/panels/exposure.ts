import { ChangeDetectionStrategy, Component, computed } from '@angular/core'
import { num, short, signed } from '../../shell/format'
import { LIMITS } from '../data/market.ts'
import type { Currency } from '../data/rates.ts'
import { live } from '../desk'
import { brief, pairName } from '../parts'

const withSign = (value: number): string => (value > 0 ? '+' : '') + short(value)

@Component({
  template: `
    <div class="panel exposure">
      <dl class="figures">
        <div><dt>Net open, USD</dt><dd>{{ short(total().open) }}</dd></div>
        <div><dt>Largest, USD</dt><dd>{{ total().largest.currency }} {{ withSign(total().largest.usd) }}</dd></div>
        <div><dt>Over limit</dt><dd [class.down]="total().over.length">{{ total().over.join(', ') || 'None' }}</dd></div>
      </dl>
      <div class="scroll">
        <table class="data compact">
          <thead><tr><th>Currency</th><th class="exposure__bar">Short or long</th><th class="num">USD million</th><th class="num exposure__wide">Amount, million</th><th class="num exposure__wide">Limit used</th><th><span hidden>Action</span></th></tr></thead>
          <tbody>
            @for (r of rows(); track r.currency) {
              <tr tabindex="0" [attr.aria-selected]="r.currency === currency()" (click)="select(r.currency)" (keydown.enter)="select(r.currency)">
                <td class="strong">{{ r.currency }}</td>
                <td class="exposure__bar"><span class="split" [class.split--over]="r.used > 1" [style.--share]="r.share"><i></i></span></td>
                <td class="num strong">{{ signed(r.usd / 1e6, 1) }}</td>
                <td class="num muted exposure__wide">{{ signed(r.amount / 1e6, 1) }}</td>
                <td class="num exposure__wide">@if (r.used > 1) { <span class="pill pill--down">Over, {{ num(r.used * 100, 0) }} %</span> } @else { {{ num(r.used * 100, 0) }} % }</td>
                <td class="num">
                  @if (r.currency !== 'USD') {
                    <button type="button" class="button button--quiet button--small" [disabled]="r.isFlat" [attr.aria-label]="'Hedge ' + r.currency" (click)="hedge(r.currency); $event.stopPropagation()" (keydown.enter)="$event.stopPropagation()">Hedge</button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <p class="note" role="status">{{ message.value() || 'A hedge brings a currency to zero with one deal against the US dollar.' }}</p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExposurePanel {
  protected readonly message = brief<string>(8000)
  protected readonly currency = computed(() => live().currency())
  protected readonly rows = computed(() => {
    const exposure = live().exposure()
    const most = Math.max(...exposure.map((e) => Math.abs(e.usd)))
    return exposure
      .map((e) => ({ ...e, share: e.usd / most, used: Math.abs(e.usd) / LIMITS[e.currency], isFlat: Math.abs(e.amount) < 1 }))
      .sort((a, b) => LIMITS[b.currency] - LIMITS[a.currency])
  })
  protected readonly total = computed(() => {
    const rows = this.rows()
    const sum = (sign: 1 | -1): number => rows.reduce((total, r) => total + Math.max(0, sign * r.usd), 0)
    return {
      // The larger side counts, as banks have to report it.
      open: Math.max(sum(1), sum(-1)),
      largest: rows.filter((r) => r.currency !== 'USD').reduce((a, b) => (Math.abs(b.usd) > Math.abs(a.usd) ? b : a)),
      over: rows.filter((r) => r.used > 1).map((r) => r.currency),
    }
  })

  protected select(currency: Currency): void {
    live().selectCurrency(currency)
  }

  protected hedge(currency: Currency): void {
    const deal = live().hedge(currency)
    if (deal) this.message.show(`${deal.side === 'buy' ? 'Bought' : 'Sold'} ${short(deal.amount)} ${pairName(deal.pair)} at ${num(deal.rate, live().get(deal.pair).digits)}. ${currency} is at zero.`)
  }

  protected readonly num = num
  protected readonly short = short
  protected readonly signed = signed
  protected readonly withSign = withSign
}

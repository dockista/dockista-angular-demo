import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, viewChild } from '@angular/core'
import type { PanelApi } from '@dockista/dom'
import { clock, num, short } from '../../shell/format'
import { FORWARD_TENORS, today, valueDate } from '../data/dates.ts'
import type { Tenor } from '../data/dates.ts'
import { QUOTE_TIME, baseOf } from '../data/market.ts'
import type { Quote, Side } from '../data/quotes.ts'
import { live } from '../desk'
import { Rate, day, pairName } from '../parts'

interface Draft { millions: string; tenor: Tenor }
const EMPTY: Draft = { millions: '25', tenor: 'Spot' }

@Component({
  imports: [Rate],
  template: `
    <div class="scroll rfq">
      @if (quote(); as q) {
        <section class="rfq__live" aria-label="Live quote">
          <div class="rfq__head">
            <svg class="ring" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="28" /><circle cx="32" cy="32" r="28" pathLength="1" [style.stroke-dashoffset]="1 - left()" />
              <text x="32" y="33">{{ seconds() }}</text>
            </svg>
            <div>
              <h2 #title tabindex="-1">{{ short(q.amount) }} {{ pairName(q.pair) }}</h2>
              <p>{{ q.bank }} · {{ q.tenor }}, {{ day(q.valueDate, true) }}</p>
            </div>
          </div>
          <div class="rfq__sides">
            <button type="button" (click)="answer('sell')"><small>Sell {{ baseOf(q.pair) }}</small>&ngsp;<app-rate [value]="q.bid" [digits]="digits(q)" /></button>
            <button type="button" (click)="answer('buy')"><small>Buy {{ baseOf(q.pair) }}</small>&ngsp;<app-rate [value]="q.ask" [digits]="digits(q)" /></button>
          </div>
          <button type="button" class="button button--quiet" (click)="answer('reject')">Turn down</button>
        </section>
      } @else {
        <form class="rfq__form" (submit)="$event.preventDefault(); ask()">
          <h2 #title tabindex="-1">{{ pairName(selected()) }}</h2>
          <div class="field">
            <label [attr.for]="id() + '-amount'">Amount in million {{ baseOf(selected()) }}</label>
            <input #amount class="input" inputmode="decimal" autocomplete="off" [id]="id() + '-amount'" [value]="draft().millions" (input)="set({ millions: amount.value })"
              [attr.aria-invalid]="error() !== ''" [attr.aria-describedby]="id() + '-note'" />
            <div class="presets">
              @for (n of presets; track n) { <button type="button" class="button button--quiet button--small" (click)="set({ millions: n })">{{ n }}M</button> }
            </div>
          </div>
          <div class="field">
            <label [attr.for]="id() + '-tenor'">Settlement</label>
            <select #tenor class="input" [id]="id() + '-tenor'" (change)="setTenor(tenor.value)">
              @for (t of tenors(); track t.tenor) { <option [value]="t.tenor" [selected]="t.tenor === draft().tenor">{{ t.tenor }} – {{ t.date }}</option> }
            </select>
          </div>
          <button class="button" [disabled]="error() !== ''">Ask for a quote</button>
        </form>
      }
      <p class="note" [class.down]="error() && !quote()" [id]="id() + '-note'" role="status">{{ note() }}</p>
      @if (past().length) {
        <h3>Earlier quotes</h3>
        <ol class="rfq__past">
          @for (q of past(); track q.id) {
            <li>
              <span class="pill" [class]="outcome(q).pill">{{ outcome(q).word }}</span>
              <strong>{{ short(q.amount) }} {{ pairName(q.pair) }}</strong>
              <time class="muted">{{ clock(q.requestedAt, false) }}</time>
              <p>{{ outcome(q).text }}</p>
              @if (q.status === 'expired' && !quote()) {
                <button type="button" class="button button--quiet button--small" (click)="askAgain(q)">Ask again</button>
              }
            </li>
          }
        </ol>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Rfq {
  readonly state = input<Partial<Draft> | null>()
  readonly id = input('')
  readonly api = input.required<PanelApi>()

  private readonly title = viewChild.required<ElementRef<HTMLElement>>('title')
  protected readonly presets = ['10', '25', '50', '100']
  protected readonly draft = computed((): Draft => ({ ...EMPTY, ...this.state() }))
  protected readonly selected = computed(() => live().selected())
  protected readonly tenors = computed(() => (['Spot', ...FORWARD_TENORS] as const).map((tenor) => ({ tenor, date: day(valueDate(this.selected(), today(), tenor), true) })))
  protected readonly error = computed(() => {
    const millions = Number(this.draft().millions)
    if (!(millions > 0)) return 'Enter an amount above zero, for example 25.'
    return millions > 500 ? 'Banks quote up to 500 million. Split a larger amount.' : ''
  })

  protected readonly quote = computed(() => live().quotes().find((q) => q.status === 'live'))
  protected readonly past = computed(() => live().quotes().filter((q) => q.status !== 'live'))
  /** The share of the time that is left. */
  protected readonly left = computed(() => Math.max(0, ((this.quote()?.expiresAt ?? 0) - live().now()) / QUOTE_TIME))
  protected readonly seconds = computed(() => Math.ceil((this.left() * QUOTE_TIME) / 1000))

  protected readonly note = computed(() => {
    if (this.quote()) return 'The price is firm until the ring is empty.'
    if (this.error()) return this.error()
    const [last] = this.past()
    // What has just happened, for a while.
    if (last && live().now() - last.requestedAt < 2 * QUOTE_TIME) return `${this.outcome(last).word}. ${this.outcome(last).text}`
    return 'The best of four banks, firm for 12 seconds.'
  })

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    const injector = inject(Injector)
    const id = computed(() => this.quote()?.id)
    // The form and the quote take each other's place. Who works with the keyboard would otherwise
    // start again at the top of the page. Not on a price: a second Enter would deal.
    effect(() => {
      id()
      if (host.contains(document.activeElement)) afterNextRender(() => this.title().nativeElement.focus(), { injector })
    })
  }

  protected set(change: Partial<Draft>): void {
    this.api().setState({ ...this.draft(), ...change })
  }

  protected setTenor(tenor: string): void {
    this.set({ tenor: tenor as Tenor })
  }

  protected ask(): void {
    if (!this.error()) live().requestQuote(this.selected(), Number(this.draft().millions), this.draft().tenor)
  }

  protected askAgain({ pair, amount, tenor }: Quote): void {
    live().requestQuote(pair, amount / 1e6, tenor)
  }

  protected answer(answer: Side | 'reject'): void {
    const quote = this.quote()
    if (quote) live().answerQuote(quote.id, answer)
  }

  protected digits(quote: Quote): number {
    return live().get(quote.pair).digits
  }

  protected outcome(q: Quote): { word: string; text: string; pill: string } {
    const digits = this.digits(q)
    if (q.status === 'dealt') {
      const isBuy = q.side === 'buy'
      return { word: isBuy ? 'Bought' : 'Sold', pill: 'pill--accent', text: `At ${num(isBuy ? q.ask : q.bid, digits)} with ${q.bank}, value ${day(q.valueDate)}.` }
    }
    const price = `${num(q.bid, digits)} / ${num(q.ask, digits)}`
    return q.status === 'expired'
      ? { word: 'Expired', pill: 'pill--warn', text: `No answer in time to ${price}.` }
      : { word: 'Turned down', pill: '', text: `${q.bank} quoted ${price}.` }
  }

  protected readonly baseOf = baseOf
  protected readonly clock = clock
  protected readonly day = day
  protected readonly pairName = pairName
  protected readonly short = short
}

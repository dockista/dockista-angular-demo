import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { PanelApi } from '@dockista/dom'
import { Canvas, gridStep } from '../../shell/canvas'
import type { Draw } from '../../shell/canvas'
import { num, signed } from '../../shell/format'
import { Segmented } from '../../shell/parts'
import { baseOf, quoteOf } from '../data/market.ts'
import { CURVE_TENORS, yearsOf, yieldOf } from '../data/rates.ts'
import type { Currency, When } from '../data/rates.ts'
import { live } from '../desk'

interface Shown { week: boolean; month: boolean }
const EARLIER = { week: 'Last week', month: 'Last month' }
/** Beside the lines for the numbers of the axis, where there is room for it. The same as in fx.css. */
const plotWidth = (width: number): number => (width > 420 ? width - 48 : width)
const DASH: Record<When, number[]> = { today: [], week: [7, 4], month: [2, 4] }
/** In basis points, with the sign. */
const points = (value: number): string => `${signed(value * 100, 0)} bp`

@Component({
  imports: [Canvas, Segmented],
  template: `
    <div class="panel curve">
      <div class="panel-head quote">
        <h2>{{ currency() }}<small>{{ tenor() }}</small></h2>
        <strong class="quote__price">{{ num(now()) }} %</strong>
        <span class="muted">{{ changes() }}</span>
        <div class="segmented--small" [segmented]="pair()" aria-label="Currency" [value]="currency()" (picked)="select($event)"></div>
      </div>
      <div class="curve__legend">
        <span><i></i>Today</span>
        @for (w of earlier; track w) {
          <button type="button" [attr.aria-pressed]="shown()[w]" (click)="toggle(w)"><i [attr.data-when]="w"></i>{{ names[w] }}</button>
        }
        <span class="curve__steep">2Y to 10Y <strong>{{ steep() }}</strong></span>
      </div>
      <div class="fill"><canvas [draw]="draw()" [label]="label()" (click)="pick($event)"></canvas></div>
      <div class="curve__tenors" role="group" aria-label="Tenor">
        @for (p of curve(); track p.tenor) {
          <button type="button" [attr.aria-pressed]="p.tenor === tenor()" (click)="selectTenor(p.tenor)">{{ p.tenor }}<small>{{ num(p.today) }}</small></button>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Curve {
  readonly state = input<Partial<Shown> | null>()
  readonly api = input.required<PanelApi>()

  protected readonly earlier = ['week', 'month'] as const
  protected readonly names = EARLIER
  protected readonly shown = computed((): Shown => ({ week: true, month: true, ...this.state() }))
  protected readonly currency = computed(() => live().currency())
  protected readonly pair = computed(() => [baseOf(live().selected()), quoteOf(live().selected())])
  protected readonly tenor = computed(() => live().tenor())

  protected readonly curve = computed(() => CURVE_TENORS.map((tenor) => {
    const at = (when: When): number => yieldOf(this.currency(), yearsOf(tenor), when)
    return { tenor, today: at('today'), week: at('week'), month: at('month') }
  }))
  protected readonly now = computed(() => yieldOf(this.currency(), yearsOf(this.tenor())))
  protected readonly changes = computed(() => {
    const than = (when: When): string => points(this.now() - yieldOf(this.currency(), yearsOf(this.tenor()), when))
    return `${than('week')} in a week, ${than('month')} in a month`
  })
  protected readonly steep = computed(() => points(yieldOf(this.currency(), 10) - yieldOf(this.currency(), 2)))
  protected readonly label = computed(() => `Yield curve of ${this.currency()}: ${this.curve().map((p) => `${p.tenor} ${num(p.today)} percent`).join(', ')}`)

  protected readonly draw = computed((): Draw => {
    const [curve, tenor, shown] = [this.curve(), this.tenor(), this.shown()]
    return ({ ctx, width, height, color }) => {
      const lines = (['month', 'week', 'today'] as const).filter((w) => w === 'today' || shown[w])
      const values = lines.flatMap((w) => curve.map((p) => p[w]))
      const [low, high] = [Math.min(...values), Math.max(...values)]
      const pad = (high - low) * 0.14 || 0.1
      const y = (v: number): number => ((high + pad - v) / (high - low + 2 * pad)) * height
      // In the middle of the buttons below, which are the axis.
      const right = plotWidth(width)
      const x = (i: number): number => ((i + 0.5) / curve.length) * right

      const chosen = curve.findIndex((p) => p.tenor === tenor)
      if (chosen >= 0) {
        ctx.fillStyle = color('hover')
        ctx.fillRect((chosen / curve.length) * right, 0, right / curve.length, height)
      }
      const step = gridStep(high - low + 2 * pad, height / 56)
      ctx.lineWidth = 1
      ctx.textBaseline = right < width ? 'middle' : 'bottom'
      ctx.fillStyle = color('text-3')
      ctx.strokeStyle = color('line-soft')
      for (let v = Math.ceil((low - pad) / step) * step; v < high + pad; v += step) {
        const at = Math.round(y(v)) + 0.5
        ctx.beginPath(); ctx.moveTo(0, at); ctx.lineTo(right, at); ctx.stroke()
        if (at > 16) ctx.fillText(num(v), right < width ? right + 12 : 12, right < width ? at : at - 2)
      }

      ctx.lineJoin = 'round'
      for (const when of lines) {
        ctx.beginPath()
        curve.forEach((p, i) => ctx.lineTo(x(i), y(p[when])))
        ctx.setLineDash(DASH[when])
        ctx.lineWidth = when === 'today' ? 2.5 : 1.5
        ctx.strokeStyle = color(when === 'today' ? 'accent' : when === 'week' ? 'text-2' : 'text-3')
        ctx.stroke()
      }
      ctx.setLineDash([])
      curve.forEach((p, i) => {
        ctx.beginPath()
        ctx.arc(x(i), y(p.today), i === chosen ? 6 : 3.5, 0, 2 * Math.PI)
        ctx.fillStyle = color(i === chosen ? 'accent' : 'card')
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = color(i === chosen ? 'card' : 'accent')
        ctx.stroke()
      })
    }
  })

  protected toggle(when: 'week' | 'month'): void {
    this.api().setState({ ...this.shown(), [when]: !this.shown()[when] })
  }

  protected pick(e: MouseEvent): void {
    const { left, width } = (e.currentTarget as HTMLElement).getBoundingClientRect()
    this.selectTenor(CURVE_TENORS[Math.min(CURVE_TENORS.length - 1, Math.floor(((e.clientX - left) / plotWidth(width)) * CURVE_TENORS.length))])
  }

  protected selectTenor(tenor: string): void {
    live().selectTenor(tenor)
  }

  protected select(currency: Currency): void {
    live().selectCurrency(currency)
  }

  protected readonly num = num
}

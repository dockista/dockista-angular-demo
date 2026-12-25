import { ChangeDetectionStrategy, Component, computed } from '@angular/core'
import { percent, tone } from '../../shell/format'
import { Canvas } from '../../shell/canvas'
import type { Draw } from '../../shell/canvas'
import { baseOf, quoteOf } from '../data/market.ts'
import type { Currency } from '../data/rates.ts'
import { live } from '../desk'

@Component({
  imports: [Canvas],
  template: `
    <div class="panel strength">
      <div class="strength__body"><div class="strength__chart"><canvas [draw]="draw()" [label]="'Strength of all currencies since the start of the day, ' + pair() + ' marked'"></canvas></div>
      <ul class="scroll">
        @for (r of rows(); track r.currency) {
          <li>
            <button type="button" [attr.aria-pressed]="r.currency === currency()" (click)="select(r.currency)">
              <strong>{{ r.currency }}</strong>
              <span class="split" [style.--share]="r.share"><i></i></span>
              <span class="num" [class]="tone(r.change)">{{ percent(r.change) }}</span>
            </button>
          </li>
        }
      </ul></div>
      <p class="note">Against the average of all ten, since the start of the day.</p>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Strength {
  protected readonly currency = computed(() => live().currency())
  protected readonly pair = computed(() => live().selected())
  protected readonly rows = computed(() => {
    const all = [...live().strength()].sort((a, b) => b.change - a.change)
    const most = Math.max(...all.map((r) => Math.abs(r.change)))
    return all.map((r) => ({ ...r, share: r.change / most }))
  })

  protected readonly draw = computed((): Draw => {
    const rows = this.rows()
    const [first, second] = [baseOf(this.pair()), quoteOf(this.pair())]
    return ({ ctx, width, height, color }) => {
      const right = width - 40
      const values = rows.flatMap((r) => r.trail)
      const [low, high] = [Math.min(...values), Math.max(...values)]
      const y = (v: number): number => 8 + ((high - v) / (high - low)) * (height - 16)
      const line = (trail: number[], stroke: string, lineWidth: number): void => {
        ctx.beginPath()
        trail.forEach((v, i) => ctx.lineTo((i / (trail.length - 1)) * right, y(v)))
        ctx.strokeStyle = stroke
        ctx.lineWidth = lineWidth
        ctx.stroke()
      }
      ctx.lineJoin = 'round'
      ctx.textBaseline = 'middle'
      line([0, 0], color('line'), 1)
      for (const r of rows) line(r.trail, color('line-strong'), 1)
      const marked = [first, second].map((c) => rows.find((r) => r.currency === c)!)
      const at = marked.map((r) => y(r.change))
      // The two names keep apart, however close the lines end.
      const gap = 13 - Math.abs(at[0] - at[1])
      if (gap > 0) at.forEach((v, i) => { at[i] = v + ((at[0] <= at[1]) === (i === 0) ? -gap : gap) / 2 })
      marked.forEach((r, i) => {
        const stroke = color(i ? 'text' : 'accent')
        line(r.trail, stroke, 2)
        ctx.fillStyle = stroke
        ctx.fillText(r.currency, right + 8, Math.max(8, Math.min(height - 8, at[i])))
      })
    }
  })

  protected select(currency: Currency): void {
    live().selectCurrency(currency)
  }

  protected readonly percent = percent
  protected readonly tone = tone
}

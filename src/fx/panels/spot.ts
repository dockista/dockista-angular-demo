import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core'
import { Canvas, gridStep } from '../../shell/canvas'
import type { Draw } from '../../shell/canvas'
import { clock, num, percent, short, tone } from '../../shell/format'
import { TRAIL_STEP } from '../data/market.ts'
import { live } from '../desk'
import { pairName } from '../parts'

const AXIS = 60
const FOOT = 22

@Component({
  imports: [Canvas],
  template: `
    <div class="panel">
      <div class="panel-head quote">
        <h2>{{ name() }}</h2>
        <strong class="quote__price">{{ num(pair().mid, pair().digits) }}</strong>
        <span class="pill" [class]="'pill--' + tone(change())">{{ percent(change()) }}</span>
        <span class="muted spot__legend"><span class="up">▲</span> bought&ensp;<span class="down">▼</span> sold</span>
      </div>
      <div class="fill"><canvas [draw]="draw()" [label]="label()" class="spot__canvas" (pointermove)="point($event)" (pointerleave)="pointer.set(null)"></canvas></div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Spot {
  protected readonly pair = computed(() => live().get(live().selected()))
  protected readonly name = computed(() => pairName(this.pair().id))
  protected readonly change = computed(() => this.pair().mid / this.pair().open - 1)
  protected readonly deals = computed(() => live().deals().filter((d) => d.pair === this.pair().id && d.tenor === 'Spot'))
  protected readonly label = computed(() => `${this.name()} over eight hours, now ${num(this.pair().mid, this.pair().digits)}, with ${this.deals().length} deals`)
  /** Where the pointer is, as a share of the width of the plot. */
  protected readonly pointer = signal<number | null>(null)

  protected point(e: PointerEvent): void {
    const { left, width } = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const share = (e.clientX - left) / (width - AXIS)
    this.pointer.set(share < 1 ? share : null)
  }

  protected readonly draw = computed((): Draw => {
    const [{ trail, digits, mid }, deals, pointer, end] = [this.pair(), this.deals(), this.pointer(), live().time()]
    return ({ ctx, width, height, color }) => {
      const right = width - AXIS
      const bottom = height - FOOT
      const last = trail.length - 1
      const start = end - last * TRAIL_STEP
      const [low, high] = [Math.min(...trail), Math.max(...trail)]
      const pad = (high - low) * 0.12
      const y = (v: number): number => ((high + pad - v) / (high - low + 2 * pad)) * bottom
      const x = (time: number): number => Math.min(right, ((time - start) / (last * TRAIL_STEP)) * right)

      ctx.lineWidth = 1
      ctx.textBaseline = 'middle'
      ctx.fillStyle = color('text-3')
      ctx.strokeStyle = color('line-soft')
      const step = gridStep(high - low + 2 * pad, bottom / 48)
      for (let v = Math.ceil((low - pad) / step) * step; v < high + pad; v += step) {
        const at = Math.round(y(v)) + 0.5
        ctx.beginPath(); ctx.moveTo(0, at); ctx.lineTo(right, at); ctx.stroke()
        if (Math.abs(at - y(mid)) > 16) ctx.fillText(num(v, digits - 1), right + 8, at)
      }
      ctx.textAlign = 'center'
      const hours = Math.ceil(480 / Math.max(1, right / 64) / 60)
      const hour = 3_600_000
      for (let time = Math.ceil(start / hour) * hour; time < end; time += hours * hour) {
        if (x(time) > 20 && x(time) < right - 14) ctx.fillText(clock(time, false), x(time), height - FOOT / 2)
      }
      ctx.textAlign = 'left'

      ctx.beginPath()
      trail.forEach((v, i) => ctx.lineTo((i / last) * right, y(v)))
      ctx.strokeStyle = color('accent')
      ctx.lineWidth = 1.75
      ctx.lineJoin = 'round'
      ctx.stroke()
      ctx.lineTo(right, bottom)
      ctx.lineTo(0, bottom)
      ctx.globalAlpha = 0.09
      ctx.fillStyle = color('accent')
      ctx.fill()
      ctx.globalAlpha = 1

      for (const deal of deals) {
        if (deal.time < start) continue
        const up = deal.side === 'buy'
        const [cx, cy] = [x(deal.time), y(deal.rate) + (up ? 7 : -7)]
        ctx.beginPath()
        ctx.moveTo(cx, cy + (up ? -5 : 5))
        ctx.lineTo(cx + 5.5, cy + (up ? 5 : -5))
        ctx.lineTo(cx - 5.5, cy + (up ? 5 : -5))
        ctx.closePath()
        ctx.lineWidth = 3
        ctx.strokeStyle = color('card')
        ctx.stroke()
        ctx.fillStyle = color(up ? 'up' : 'down')
        ctx.fill()
      }

      const tag = (text: string, at: number, back: string, front: string): void => {
        ctx.fillStyle = back
        ctx.beginPath(); ctx.roundRect(right + 2, at - 9, AXIS - 4, 18, 5); ctx.fill()
        ctx.fillStyle = front
        ctx.fillText(text, right + 7, at)
      }
      tag(num(mid, digits), y(mid), color('accent'), color('on-accent'))
      if (pointer === null) return
      const i = Math.round(pointer * last)
      const time = start + i * TRAIL_STEP
      const at = x(time)
      ctx.strokeStyle = color('text-3')
      ctx.lineWidth = 1
      ctx.setLineDash([2, 4])
      ctx.beginPath(); ctx.moveTo(at, 0); ctx.lineTo(at, bottom); ctx.stroke()
      ctx.setLineDash([])
      ctx.beginPath(); ctx.arc(at, y(trail[i]), 4, 0, 2 * Math.PI)
      ctx.fillStyle = color('accent')
      ctx.fill()
      const near = deals.find((d) => Math.abs(d.time - time) < TRAIL_STEP)
      const text = `${clock(time, false)}  ${num(trail[i], digits)}${near ? `  ${near.side === 'buy' ? 'Bought' : 'Sold'} ${short(near.amount)}` : ''}`
      const w = ctx.measureText(text).width + 16
      const left = Math.max(4, Math.min(right - w - 4, at - w / 2))
      ctx.fillStyle = color('thumb')
      ctx.beginPath(); ctx.roundRect(left, 4, w, 22, 6); ctx.fill()
      ctx.fillStyle = color('text')
      ctx.fillText(text, left + 8, 15)
    }
  })

  protected readonly num = num
  protected readonly percent = percent
  protected readonly tone = tone
}

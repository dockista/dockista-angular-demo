import { DestroyRef, Directive, ElementRef, effect, inject, input } from '@angular/core'

export interface Picture {
  ctx: CanvasRenderingContext2D
  width: number
  height: number
  /** A colour of the theme, for example `color('up')`. */
  color: (name: string) => string
}
/** Draws everything. Called when it changes, and with every new size and theme. */
export type Draw = (picture: Picture) => void

/** A canvas that is sharp on every screen and always as large as its place. */
@Directive({ selector: 'canvas[draw]', host: { role: 'img', '[attr.aria-label]': 'label()' } })
export class Canvas {
  readonly draw = input.required<Draw>()
  /** Says in words what can be seen. */
  readonly label = input.required<string>()

  constructor() {
    const canvas = inject<ElementRef<HTMLCanvasElement>>(ElementRef).nativeElement
    let draw: Draw = () => {}
    const paint = (): void => {
      const { clientWidth: width, clientHeight: height } = canvas
      const ctx = canvas.getContext('2d')
      if (!ctx || !width || !height) return
      const ratio = canvas.ownerDocument.defaultView?.devicePixelRatio ?? 1
      const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)]
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h })
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, width, height)
      const style = getComputedStyle(canvas)
      ctx.font = `11px ${style.fontFamily}`
      ctx.globalAlpha = 1
      draw({ ctx, width, height, color: (name) => style.getPropertyValue(`--${name}`) })
    }
    const resized = new ResizeObserver(paint)
    resized.observe(canvas)
    const themed = new MutationObserver(paint)
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    inject(DestroyRef).onDestroy(() => {
      resized.disconnect()
      themed.disconnect()
    })
    effect(() => {
      draw = this.draw()
      paint()
    })
  }
}

/** The distance of grid lines, so that there are about `count` of them at round values. */
export function gridStep(range: number, count: number): number {
  const raw = range / Math.max(2, count)
  const unit = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 5, 10].map((m) => m * unit).find((step) => step >= raw)!
}

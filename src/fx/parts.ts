import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core'
import type { Signal } from '@angular/core'
import { num } from '../shell/format'

/** EUR / USD */
export const pairName = (pair: string): string => `${pair.slice(0, 3)} / ${pair.slice(3)}`

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const DAY_YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
/** 29 Dec, or 29 Dec 2027 */
export const day = (date: string, year = false): string => (year ? DAY_YEAR : DAY).format(new Date(`${date}T00:00:00Z`))

/** A message that goes away by itself. Only for use in a component. */
export function brief<T>(ms: number): { value: Signal<T | null>; show(value: T): void } {
  const value = signal<T | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined
  inject(DestroyRef).onDestroy(() => clearTimeout(timer))
  return {
    value: value.asReadonly(),
    show(next) {
      value.set(next)
      clearTimeout(timer)
      timer = setTimeout(() => value.set(null), ms)
    },
  }
}

/** The part of a rate that matters stands out: 1.17 42 5 */
@Component({
  selector: 'app-rate',
  template: '{{ text().slice(0, -3) }}<b>{{ text().slice(-3, -1) }}</b><sup>{{ text().slice(-1) }}</sup>',
  host: { class: 'rate' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Rate {
  readonly value = input.required<number>()
  readonly digits = input.required<number>()
  protected readonly text = computed(() => num(this.value(), this.digits()).replace(',', ''))
}

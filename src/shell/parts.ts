import { ChangeDetectionStrategy, Component, DestroyRef, Directive, ElementRef, computed, effect, inject, input, output, signal } from '@angular/core'
import type { OnInit } from '@angular/core'
import { iconPath } from './icons'
import type { Shell } from './shell'

@Component({
  selector: 'svg[icon]',
  template: '<svg:path [attr.d]="path()" />',
  host: {
    viewBox: '0 0 16 16', '[attr.width]': 'size()', '[attr.height]': 'size()', fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.3', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Icon {
  readonly icon = input.required<string>()
  readonly size = input(16)
  protected readonly path = computed(() => iconPath(this.icon()))
}

/** One of a few. Its host is the bar itself. */
@Component({
  selector: '[segmented]',
  template: `
    @for (option of options(); track option) {
      <button type="button" [attr.aria-pressed]="option === value()" (click)="picked.emit(option)">{{ option }}</button>
    }
  `,
  host: { class: 'segmented', role: 'group' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Segmented<T extends string> {
  readonly options = input.required<readonly T[]>({ alias: 'segmented' })
  readonly value = input.required<T>()
  readonly picked = output<T>()
}

/** Lights up when the number changes. */
@Directive({ selector: '[tick]' })
export class Tick {
  readonly tick = input.required<number>()

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let before: number | undefined
    effect(() => {
      const value = this.tick()
      if (before !== undefined && value !== before && !still.matches) {
        el.animate({ backgroundColor: [`color-mix(in srgb, var(--${value > before ? 'up' : 'down'}) 15%, transparent)`, 'transparent'] }, { duration: 700, easing: 'ease-out' })
      }
      before = value
    })
  }
}

/** The bar above the layout. */
@Component({
  selector: 'app-toolbar',
  imports: [Icon, Segmented],
  template: `
    <header class="bar">
      <div class="bar__side">
        <div class="brand">
          <a href="../" aria-label="All demos">
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <path fill="#3b74e8" d="M22 5a3 3 0 0 1 3-3h2a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3H8a6 6 0 0 1-6-6h17a3 3 0 0 0 3-3z" />
              <path fill="#f28c28" d="M8 8h9a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H2v-8a6 6 0 0 1 6-6z" />
            </svg>
          </a>
          <span>{{ name() }}</span>
        </div>
        <button type="button" class="search-button" (click)="shell().search()">
          <svg icon="search" [size]="14"></svg><span>Find a panel</span><kbd>{{ modifier }} K</kbd>
        </button>
      </div>
      <div [segmented]="shell().workspaces" aria-label="Workspace" [value]="workspace()" (picked)="shell().openWorkspace($event)"></div>
      <div class="bar__side bar__side--end">
        <ng-content />
        <button type="button" class="icon-button" title="Undo" aria-label="Undo" [disabled]="!canUndo()" (click)="shell().history.undo()"><svg icon="undo"></svg></button>
        <button type="button" class="icon-button" title="Redo" aria-label="Redo" [disabled]="!canRedo()" (click)="shell().history.redo()"><svg icon="redo"></svg></button>
        <button type="button" class="icon-button" title="Reset this workspace" aria-label="Reset this workspace" (click)="shell().resetWorkspace()"><svg icon="reset"></svg></button>
        <span class="divider"></span>
        <button #add type="button" class="icon-button" title="Panels" aria-label="Panels" (click)="shell().openPanelMenu(add)"><svg icon="plus"></svg></button>
        <button type="button" class="icon-button" [title]="themeLabel()" [attr.aria-label]="themeLabel()" (click)="switchTheme()">
          <svg [icon]="theme() === 'dark' ? 'sun' : 'moon'"></svg>
        </button>
      </div>
    </header>
  `,
  host: { style: 'display: contents' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Toolbar implements OnInit {
  readonly shell = input.required<Shell<unknown>>()
  readonly name = input.required<string>()

  protected readonly modifier = navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl'
  protected readonly canUndo = signal(false)
  protected readonly canRedo = signal(false)
  protected readonly workspace = signal('')
  protected readonly theme = signal('')
  protected readonly themeLabel = computed(() => (this.theme() === 'dark' ? 'Light appearance' : 'Dark appearance'))
  private readonly destroyed = inject(DestroyRef)

  ngOnInit(): void {
    const { history, workspace, theme, subscribe } = this.shell()
    const showHistory = (): void => {
      this.canUndo.set(history.canUndo)
      this.canRedo.set(history.canRedo)
    }
    const showShell = (): void => {
      this.workspace.set(workspace())
      this.theme.set(theme())
    }
    showHistory()
    showShell()
    this.destroyed.onDestroy(history.subscribe(showHistory))
    this.destroyed.onDestroy(subscribe(showShell))
  }

  protected switchTheme(): void {
    this.shell().setTheme(this.theme() === 'dark' ? 'light' : 'dark')
  }
}

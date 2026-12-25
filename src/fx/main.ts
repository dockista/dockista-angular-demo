import { ChangeDetectionStrategy, Component, computed } from '@angular/core'
import type { Type } from '@angular/core'
import { bootstrapApplication } from '@angular/platform-browser'
import { DockistaComponent } from '@dockista/angular'
import '@dockista/dom/base.css'
import '../shell/shell.css'
import './theme.css'
import './fx.css'

import { short, signed, tone } from '../shell/format'
import { Toolbar } from '../shell/parts'
import { live, shell } from './desk'
import type { PanelType } from './desk'
import { Banks } from './panels/banks'
import { Blotter } from './panels/blotter'
import { Curve } from './panels/curve'
import { ExposurePanel } from './panels/exposure'
import { Forwards } from './panels/forwards'
import { Ladder } from './panels/ladder'
import { Matrix } from './panels/matrix'
import { Rfq } from './panels/rfq'
import { Spot } from './panels/spot'
import { Strength } from './panels/strength'
import { Tiles } from './panels/tiles'

const panels: Record<PanelType, Type<unknown>> = {
  tiles: Tiles, matrix: Matrix, spot: Spot, ladder: Ladder, rfq: Rfq, blotter: Blotter,
  exposure: ExposurePanel, curve: Curve, forwards: Forwards, banks: Banks, strength: Strength,
}

@Component({
  selector: '[fx-desk]',
  imports: [DockistaComponent, Toolbar],
  template: `
    @if (!shell.isChild) {
      <app-toolbar [shell]="shell" name="FX and rates">
        <div class="kpis">
          <div class="kpi"><span>Profit today, USD</span><strong [class]="tone(totals().profit)">{{ signed(totals().profit, 0) }}</strong></div>
          <div class="kpi"><span>Turnover, USD</span><strong>{{ short(totals().turnover) }}</strong></div>
        </div>
      </app-toolbar>
    }
    <main class="layout">
      <dockista [engine]="shell.engine" [renderer]="shell.renderer" [mount]="!shell.isChild" [panels]="panels" />
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Desk {
  protected readonly shell = shell
  protected readonly panels = panels
  protected readonly totals = computed(() => live().totals())
  protected readonly signed = signed
  protected readonly short = short
  protected readonly tone = tone
}

bootstrapApplication(Desk).catch((error) => console.error(error))

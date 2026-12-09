import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NativeHeader, NativeTab, NativeTabsOutlet, type TabIcon } from '@ng-native/router';
import { TAB_SVG_ICONS } from '../core/icons/app-icons';

@Component({
  selector: 'app-tabs-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NativeHeader, NativeTab, NativeTabsOutlet],
  template: `
    <native-header [hidden]="true" />
    <native-tabs-outlet>
      <native-tab path="dashboard" title="Inicio" [icon]="dashboardIcon" />
      <native-tab path="productos" title="Productos" [icon]="productosIcon" />
      <native-tab path="ventas" title="POS" [icon]="ventasIcon" />
      <native-tab path="cuenta" title="Cuenta" [icon]="cuentaIcon" />
    </native-tabs-outlet>
  `,
  styles: `
    :host {
      flex: 1;
    }
  `,
})
export class TabsShell {
  protected readonly dashboardIcon: TabIcon = { svg: TAB_SVG_ICONS.dashboard };
  protected readonly productosIcon: TabIcon = { svg: TAB_SVG_ICONS.productos };
  protected readonly ventasIcon: TabIcon = { svg: TAB_SVG_ICONS.ventas };
  protected readonly cuentaIcon: TabIcon = { svg: TAB_SVG_ICONS.cuenta };
}

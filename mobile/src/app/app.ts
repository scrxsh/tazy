import { ChangeDetectionStrategy, Component, ViewEncapsulation, inject } from '@angular/core';
import { Pressable, SafeAreaProvider, Text, View } from '@ng-native/components';
import { StatusBar } from '@ng-native/device';
import { NgIcon } from '@ng-native/icons';
import { NativeStackOutlet } from '@ng-native/router';
import { ToastService } from './core/ui/toast.service';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [NativeStackOutlet, NgIcon, Pressable, SafeAreaProvider, Text, View],
  template: `
    <safe-area-provider>
      <native-stack-outlet />
      @if (toast.current(); as item) {
        <view class="tazy-toast-host" pointerEvents="box-none">
          <pressable
            accessibilityRole="button"
            class="tazy-toast-pill"
            [class.tazy-toast-pill--success]="item.type === 'success'"
            [class.tazy-toast-pill--error]="item.type === 'error'"
            (press)="toast.dismiss()"
          >
            <text class="tazy-toast-text">{{ item.message }}</text>
            <ng-icon name="lucideX" [size]="16" color="#ffffff" />
          </pressable>
        </view>
      }
    </safe-area-provider>
  `,
  styleUrl: './styles/theme.css',
})
export class App {
  protected readonly toast = inject(ToastService);

  constructor() {
    inject(StatusBar).set({ style: 'auto' });
  }
}

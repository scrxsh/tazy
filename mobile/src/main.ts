// Expo's runtime: its fetch, whose response streams a body, and URL, TextDecoderStream and
// structuredClone. Metro runs it before this file only when something imports it, and nothing
// else does in a release build, which would then get React Native's fetch, with no body.
import 'expo';
import { withInterceptors } from '@angular/common/http';
import { inject, provideAppInitializer } from '@angular/core';
import { withComponentInputBinding } from '@angular/router';
import { provideIcons } from '@ng-icons/core';
import { currentConditions, deviceTokens, watchConditions } from '@ng-native/device';
import { getFabricUIManager, registerPlatformComponents } from '@ng-native/fabric';
import { SvgImages } from '@ng-native/icons';
import { mount } from '@ng-native/platform';
import { provideNativeHttpClient } from '@ng-native/platform/http';
import {
  provideNativeRouter,
  withHeaderDefaults,
  withSvgIcons,
  withTabDefaults,
} from '@ng-native/router';
import { AppRegistry, Image, Platform, processColor } from 'react-native';
import { App } from './app/app.ts';
import { routes } from './app/app.routes.ts';
import { authInterceptor } from './app/core/auth/auth.interceptor.ts';
import { AuthService } from './app/core/auth/auth.service.ts';
import { ApiConfigService } from './app/core/config/api-config.service.ts';
import { TAZY_ICONS } from './app/core/icons/app-icons.ts';

registerPlatformComponents(Platform.OS);

const appProviders = [
  provideNativeRouter(
    routes,
    withComponentInputBinding(),
    withSvgIcons(SvgImages),
    withHeaderDefaults((scheme) => ({
      backgroundColor: scheme === 'dark' ? '#1a1b21' : '#faf8ff',
      titleColor: scheme === 'dark' ? '#e2e2e9' : '#1a1b21',
      color: scheme === 'dark' ? '#b4c5ff' : '#2653b5',
    })),
    withTabDefaults((scheme) => ({
      tintColor: scheme === 'dark' ? '#b4c5ff' : '#2653b5',
      backgroundColor: scheme === 'dark' ? '#1a1b21' : '#ffffff',
    }))
  ),
  provideNativeHttpClient(withInterceptors([authInterceptor])),
  provideIcons(TAZY_ICONS),
  provideAppInitializer(async () => {
    const apiConfig = inject(ApiConfigService);
    const auth = inject(AuthService);
    await apiConfig.init();
    await auth.init();
  }),
];

/** What `mount` takes, for the app and for the tests that run inside it. */
const mountOptions = () => ({
  processColor,
  conditions: currentConditions(),
  tokens: deviceTokens(),
  resolveAssetSource: (value: unknown) => Image.resolveAssetSource(value as never),
  providers: appProviders,
});

if (process.env.EXPO_PUBLIC_DEVICE_TESTS) {
  const { startDeviceTests } =
    require('@ng-native/testing/device/host') as typeof import('@ng-native/testing/device/host');
  startDeviceTests({
    mount: mountOptions,
    onMount: (app) => {
      const stopWatching = watchConditions(app.engine);
      app.applicationRef.onDestroy(stopWatching);
    },
  });
} else {
  AppRegistry.registerRunnable('main', ({ rootTag }) => {
    const app = mount(Number(rootTag), App, getFabricUIManager(), mountOptions());
    const stopWatching = watchConditions(app.engine);
    app.applicationRef.onDestroy(stopWatching);
  });
}

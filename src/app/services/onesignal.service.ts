import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class OneSignalService {
  async init(): Promise<void> {
    if (Capacitor.getPlatform() !== 'android') {
      return;
    }

    const appId = environment.oneSignalAppId;
    if (!appId) {
      return;
    }

    const cordova = (window as Window & { cordova?: unknown }).cordova;
    if (!cordova) {
      return;
    }

    try {
      const mod = await import('onesignal-cordova-plugin');
      const oneSignal = mod.default;
      oneSignal.initialize(appId);
      void oneSignal.Notifications.requestPermission(false);
    } catch (error) {
      console.warn('OneSignal init skipped', error);
    }
  }
}

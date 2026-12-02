import { Injectable } from '@angular/core';
import {
  BiometricAuth,
  BiometryType,
} from '@aparajita/capacitor-biometric-auth';
import { Capacitor } from '@capacitor/core';

@Injectable({
  providedIn: 'root',
})
export class BiometricService {
  private verifiedInSession = false;

  async authenticateForTodoList(): Promise<boolean> {
    if (this.verifiedInSession) {
      return true;
    }

    try {
      if (!Capacitor.isNativePlatform()) {
        try {
          await BiometricAuth.setBiometryType(
            BiometryType.fingerprintAuthentication
          );
          await BiometricAuth.setBiometryIsEnrolled(true);
        } catch {
          this.verifiedInSession = true;
          return true;
        }
      }

      const biometry = await BiometricAuth.checkBiometry();
      if (!biometry.isAvailable) {
        this.verifiedInSession = true;
        return true;
      }

      await BiometricAuth.authenticate({
        reason: 'Підтвердіть особу для доступу до ToDo List',
        cancelTitle: 'Скасувати',
        allowDeviceCredential: false,
      });

      this.verifiedInSession = true;
      return true;
    } catch {
      return false;
    }
  }

  resetSession(): void {
    this.verifiedInSession = false;
  }
}

import { Injectable } from '@angular/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

@Injectable({
  providedIn: 'root',
})
export class HapticsService {
  async taskAdded(): Promise<void> {
    await this.safe(() => Haptics.impact({ style: ImpactStyle.Medium }));
  }

  async taskCompleted(): Promise<void> {
    await this.safe(() =>
      Haptics.notification({ type: NotificationType.Success })
    );
  }

  async taskUncompleted(): Promise<void> {
    await this.safe(() => Haptics.impact({ style: ImpactStyle.Light }));
  }

  private async safe(run: () => Promise<void>): Promise<void> {
    try {
      await run();
    } catch {
      // Desktop browsers do not implement navigator.vibrate.
    }
  }
}

import { Injectable } from '@angular/core';
import { Network } from '@capacitor/network';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class NetworkService {
  private readonly connectedSubject = new BehaviorSubject<boolean>(true);
  readonly isOnline$: Observable<boolean> = this.connectedSubject.asObservable();

  constructor() {
    void this.refreshStatus();
    Network.addListener('networkStatusChange', (status) => {
      this.connectedSubject.next(status.connected);
    });
  }

  async isOnline(): Promise<boolean> {
    try {
      const status = await Network.getStatus();
      this.connectedSubject.next(status.connected);
      return status.connected;
    } catch {
      return true;
    }
  }

  private async refreshStatus(): Promise<void> {
    try {
      const status = await Network.getStatus();
      this.connectedSubject.next(status.connected);
    } catch {
      this.connectedSubject.next(true);
    }
  }
}

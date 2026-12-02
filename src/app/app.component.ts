import { Component, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Platform } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { NetworkService } from './services/network.service';
import { OneSignalService } from './services/onesignal.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: false,
})
export class AppComponent implements OnDestroy {
  private networkSub?: Subscription;

  constructor(
    private platform: Platform,
    private networkService: NetworkService,
    private router: Router,
    private oneSignalService: OneSignalService
  ) {
    void this.platform.ready().then(() => {
      this.oneSignalService.init();
      this.networkSub = this.networkService.isOnline$.subscribe((online) => {
        if (!online && !this.router.url.includes('/offline')) {
          void this.router.navigateByUrl('/offline', { replaceUrl: true });
        }
      });
    });
  }

  ngOnDestroy(): void {
    this.networkSub?.unsubscribe();
  }
}

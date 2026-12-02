import { Component } from '@angular/core';
import { NetworkService } from '../services/network.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-offline',
  templateUrl: './offline.page.html',
  styleUrls: ['./offline.page.scss'],
  standalone: false,
})
export class OfflinePage {
  constructor(
    private networkService: NetworkService,
    private router: Router
  ) {}

  async retry(): Promise<void> {
    if (await this.networkService.isOnline()) {
      await this.router.navigateByUrl('/login', { replaceUrl: true });
    }
  }
}

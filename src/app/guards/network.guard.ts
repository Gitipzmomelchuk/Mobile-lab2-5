import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { NetworkService } from '../services/network.service';

export const networkGuard: CanActivateFn = async () => {
  const network = inject(NetworkService);
  const router = inject(Router);

  if (await network.isOnline()) {
    return true;
  }

  return router.createUrlTree(['/offline']);
};

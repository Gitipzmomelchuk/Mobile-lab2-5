import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { BiometricService } from '../services/biometric.service';

export const biometricGuard: CanActivateFn = async () => {
  const biometric = inject(BiometricService);
  const router = inject(Router);
  const auth = inject(AuthService);

  const ok = await biometric.authenticateForTodoList();
  if (ok) {
    return true;
  }

  biometric.resetSession();
  await auth.signOut().catch(() => undefined);
  return router.createUrlTree(['/login'], {
    queryParams: { biometric: 'cancelled' },
  });
};

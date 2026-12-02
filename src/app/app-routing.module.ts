import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';
import { biometricGuard } from './guards/biometric.guard';
import { guestGuard } from './guards/guest.guard';
import { networkGuard } from './guards/network.guard';

const routes: Routes = [
  {
    path: 'home',
    loadChildren: () =>
      import('./home/home.module').then((m) => m.HomePageModule),
    canActivate: [networkGuard, authGuard, biometricGuard],
  },
  {
    path: 'map',
    loadChildren: () =>
      import('./map/map.module').then((m) => m.MapPageModule),
    canActivate: [networkGuard, authGuard, biometricGuard],
  },
  {
    path: 'login',
    loadChildren: () =>
      import('./auth/login/login.module').then((m) => m.LoginPageModule),
    canActivate: [networkGuard, guestGuard],
  },
  {
    path: 'register',
    loadChildren: () =>
      import('./auth/register/register.module').then((m) => m.RegisterPageModule),
    canActivate: [networkGuard, guestGuard],
  },
  {
    path: 'offline',
    loadChildren: () =>
      import('./offline/offline.module').then((m) => m.OfflinePageModule),
  },
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules }),
  ],
  exports: [RouterModule],
})
export class AppRoutingModule {}
